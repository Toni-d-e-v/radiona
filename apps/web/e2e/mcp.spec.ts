import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { login, logout } from './helpers';

/** The MCP endpoint (build-plan Phase 15) over real HTTP, against the demo seed. */
const OWNER = { email: 'owner@example.com', password: 'password123' };
const OUTSIDER = { email: 'outsider@example.com', password: 'password123' };

test.describe.configure({ mode: 'serial', timeout: 60_000 });

async function createToken(page: Page, name: string, scope: 'write' | 'read'): Promise<string> {
  await page.goto('/settings/account');
  const form = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Create token' }) });
  await form.getByLabel('Name').fill(name);
  await form.getByLabel('Access').selectOption(scope);
  await form.getByRole('button', { name: 'Create token' }).click();
  const token = page.getByLabel('New API token');
  await expect(token).toHaveValue(/^rdn_/);
  return token.inputValue();
}

let id = 0;
async function rpc(request: APIRequestContext, token: string, method: string, params?: unknown) {
  id += 1;
  const res = await request.post('/api/mcp', {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json, text/event-stream' },
    data: { jsonrpc: '2.0', id, method, params },
  });
  expect(res.status()).toBe(200);
  return res.json();
}

const callTool = (request: APIRequestContext, token: string, name: string, args: object = {}) =>
  rpc(request, token, 'tools/call', { name, arguments: args });

let ownerToken = '';
let readToken = '';
let outsiderToken = '';

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.41' },
  });
  const page = await context.newPage();
  await login(page, OWNER.email, OWNER.password);
  ownerToken = await createToken(page, 'mcp write', 'write');
  readToken = await createToken(page, 'mcp read', 'read');
  await logout(page);
  await login(page, OUTSIDER.email, OUTSIDER.password);
  outsiderToken = await createToken(page, 'mcp outsider', 'write');
  await context.close();
});

test('needs a token', async ({ request }) => {
  const res = await request.post('/api/mcp', {
    data: { jsonrpc: '2.0', id: 1, method: 'initialize' },
  });
  expect(res.status()).toBe(401);
});

test('initializes, lists tools and works a document end to end', async ({ request }) => {
  const init = await rpc(request, ownerToken, 'initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'e2e', version: '1' },
  });
  expect(init.result.serverInfo.name).toBe('radiona');
  const notified = await request.post('/api/mcp', {
    headers: { Authorization: `Bearer ${ownerToken}` },
    data: { jsonrpc: '2.0', method: 'notifications/initialized' },
  });
  expect(notified.status()).toBe(202);

  const tools = (await rpc(request, ownerToken, 'tools/list')).result.tools as { name: string }[];
  expect(tools.map((t) => t.name)).toEqual(
    expect.arrayContaining(['list_projects', 'read_page', 'create_page', 'update_page']),
  );

  const projects = (await callTool(request, ownerToken, 'list_projects')).result.structuredContent
    .items as { id: string; name: string }[];
  const project = projects.find((p) => p.name === 'Website Redesign');
  expect(project).toBeTruthy();

  const created = (
    await callTool(request, ownerToken, 'create_page', {
      project_id: project?.id,
      title: 'Written by an agent',
      markdown: '# Plan\n\n1. Read the brief\n2. Ship it',
    })
  ).result;
  expect(created.isError).toBeUndefined();
  const pageId = created.structuredContent.id as string;

  await callTool(request, ownerToken, 'update_page', {
    page_id: pageId,
    markdown: 'Shipped.',
  });
  await expect(async () => {
    const read = (await callTool(request, ownerToken, 'read_page', { page_id: pageId })).result;
    expect(read.structuredContent.markdown).toContain('Shipped.');
  }).toPass({ timeout: 10_000 });
});

test('a read-only token gets read tools only', async ({ request }) => {
  const tools = (await rpc(request, readToken, 'tools/list')).result.tools as { name: string }[];
  expect(tools.map((t) => t.name)).toContain('read_page');
  expect(tools.map((t) => t.name)).not.toContain('create_page');
  const refused = await callTool(request, readToken, 'create_client', { name: 'Nope' });
  expect(refused.error.message).toBe('This token is read-only');
});

test('a token never sees past its owner’s permissions', async ({ request }) => {
  const projects = (await callTool(request, outsiderToken, 'list_projects')).result
    .structuredContent.items;
  expect(projects).toEqual([]);
  const invoices = (await callTool(request, outsiderToken, 'list_invoices')).result;
  expect(invoices.isError).toBe(true);
  const client = (await callTool(request, outsiderToken, 'create_client', { name: 'Nope' })).result;
  expect(client.isError).toBe(true);
  expect(client.content[0].text).toContain('Only owners and admins');
});
