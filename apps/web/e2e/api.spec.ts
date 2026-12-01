import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { login, logout } from './helpers';

/**
 * Personal API tokens and `/api/v1` (build-plan Phase 12), against the demo seed.
 * A token must act exactly as its user: same projects, same visibility ladder,
 * and a page write must reach editors who have the page open.
 */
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

function api(request: APIRequestContext, token: string) {
  const headers = { Authorization: `Bearer ${token}` };
  return {
    get: (path: string) => request.get(`/api/v1${path}`, { headers }),
    post: (path: string, data: unknown) => request.post(`/api/v1${path}`, { headers, data }),
    patch: (path: string, data: unknown) => request.patch(`/api/v1${path}`, { headers, data }),
  };
}

let ownerPage: Page;
let writeToken = '';
let readToken = '';
let projectId = '';
let pageId = '';

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.7' },
  });
  ownerPage = await context.newPage();
  await login(ownerPage, OWNER.email, OWNER.password);
});

test('no token, a made-up token: 401', async ({ request }) => {
  expect((await request.get('/api/v1/projects')).status()).toBe(401);
  expect((await api(request, 'rdn_nope').get('/projects')).status()).toBe(401);
});

test('an owner token lists projects and creates a page from markdown', async ({ request }) => {
  writeToken = await createToken(ownerPage, 'e2e write', 'write');
  const client = api(request, writeToken);

  const me = await (await client.get('/me')).json();
  expect(me.scope).toBe('write');

  const projects = (await (await client.get('/projects')).json()) as { id: string; name: string }[];
  const project = projects.find((p) => p.name === 'Website Redesign');
  expect(project).toBeTruthy();
  projectId = project?.id ?? '';

  const created = await client.post(`/projects/${projectId}/pages`, {
    title: 'From the API',
    markdown: '## Release notes\n\n- First item\n- Second item',
  });
  expect(created.status()).toBe(200);
  const body = await created.json();
  pageId = body.id;
  expect(body.visibility).toBe('internal');
  expect(body.markdown).toContain('Release notes');
});

test('replacing content reaches an editor that has the page open', async ({ request }) => {
  await ownerPage.goto(`/projects/${projectId}/pages/${pageId}`);
  await expect(ownerPage.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });
  await expect(ownerPage.locator('.bn-editor')).toContainText('First item');

  const res = await api(request, writeToken).patch(`/pages/${pageId}`, {
    markdown: '# Synced\n\nWritten while the page was open.',
  });
  expect(res.status()).toBe(200);
  await expect(ownerPage.locator('.bn-editor')).toContainText('Written while the page was open.');
  await expect(ownerPage.locator('.bn-editor')).not.toContainText('First item');

  // And the stored snapshot follows, so the API reads back what it wrote.
  await expect(async () => {
    const page = await (await api(request, writeToken).get(`/pages/${pageId}`)).json();
    expect(page.markdown).toContain('Written while the page was open.');
  }).toPass({ timeout: 10_000 });
});

test('a read-only token reads but cannot write', async ({ request }) => {
  readToken = await createToken(ownerPage, 'e2e read', 'read');
  const client = api(request, readToken);
  expect((await client.get(`/pages/${pageId}`)).status()).toBe(200);
  expect((await client.patch(`/pages/${pageId}`, { title: 'Nope' })).status()).toBe(403);
  expect((await client.post(`/projects/${projectId}/tasks`, { title: 'Nope' })).status()).toBe(403);
});

test('a revoked token stops working at once', async ({ request }) => {
  await ownerPage.goto('/settings/account');
  const row = ownerPage.getByRole('listitem').filter({ hasText: 'e2e read' });
  await row.getByRole('button', { name: 'Revoke' }).click();
  await ownerPage.getByRole('dialog').getByRole('button', { name: 'Revoke' }).click();
  await expect(ownerPage.getByRole('listitem').filter({ hasText: 'e2e read' })).toHaveCount(0);
  expect((await api(request, readToken).get('/me')).status()).toBe(401);
});

test('a staff member’s token sees only their own projects', async ({ browser, request }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.8' },
  });
  const page = await context.newPage();
  await login(page, OUTSIDER.email, OUTSIDER.password);
  const token = await createToken(page, 'outsider', 'write');
  await logout(page);
  await context.close();

  const client = api(request, token);
  const projects = (await (await client.get('/projects')).json()) as unknown[];
  expect(projects).toHaveLength(0);
  expect((await client.get(`/pages/${pageId}`)).status()).toBe(404);
  expect((await client.get(`/projects/${projectId}/pages`)).status()).toBe(404);
  expect((await client.patch(`/pages/${pageId}`, { markdown: 'x' })).status()).toBe(404);
  expect((await client.post('/clients', { name: 'Not allowed' })).status()).toBe(403);
});
