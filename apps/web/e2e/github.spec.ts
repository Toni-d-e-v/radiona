import { createHmac } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * Linked GitHub repositories (build-plan Phase 13), against the demo seed and the
 * stand-in GitHub in `e2e/github-mock.ts`.
 */
const OWNER = { email: 'owner@example.com', password: 'password123' };
const GUEST = { email: 'guest@example.com', password: 'guestpass1' };
const MOCK = `http://127.0.0.1:${process.env.GITHUB_MOCK_PORT ?? '3399'}`;
const TOKEN = 'ghp_e2eMockTokenForRadionaTests0001';

test.describe.configure({ mode: 'serial', timeout: 90_000 });

let page: Page;
let projectPath = '';

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.21' },
  });
  page = await context.newPage();
  await login(page, OWNER.email, OWNER.password);
  await page.goto('/dashboard');
  const href = await page
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  projectPath = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  expect(projectPath).not.toBe('');
});

test('the owner connects GitHub', async () => {
  await page.goto('/settings/github');
  await page.getByLabel('GitHub token').fill(TOKEN);
  await page.getByRole('button', { name: 'Connect GitHub' }).click();
  await expect(page.getByText('Connected as e2e-bot.').first()).toBeVisible();
});

test('linking a repository mirrors its docs folder into pages', async () => {
  await page.goto(`${projectPath}/code`);
  await page.getByLabel('Repository').fill('https://github.com/acme/site');
  await page.getByRole('button', { name: 'Link repository' }).click();
  await expect(page.getByRole('link', { name: 'acme/site' })).toBeVisible();

  // The first sync runs after the response.
  await expect(async () => {
    await page.goto(`${projectPath}/pages`);
    const main = page.getByRole('main');
    await expect(main.getByRole('link', { name: 'Docs · site' })).toBeVisible({ timeout: 1_000 });
    await expect(main.getByRole('link', { name: 'Handbook' })).toBeVisible({ timeout: 1_000 });
    await expect(main.getByRole('link', { name: 'Deploying' })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 30_000 });

  await page.getByRole('main').getByRole('link', { name: 'Handbook' }).click();
  await expect(page.getByText(/Synced from/)).toBeVisible();
  await expect(page.locator('.bn-editor')).toContainText('How the site is built.');
});

test('a signed push updates the synced page; a forged one is ignored', async ({ request }) => {
  await page.goto(`${projectPath}/code`);
  await page.getByText('Set up the push webhook by hand').click();
  const hookUrl =
    (
      await page
        .locator('details ol > li', { hasText: 'Payload URL' })
        .locator('.font-mono')
        .textContent()
    )?.trim() ?? '';
  expect(hookUrl).toMatch(/\/api\/webhooks\/github\/[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'Show secret' }).click();
  const secret =
    (
      await page
        .locator('details ol > li', { hasText: 'Secret:' })
        .locator('.font-mono')
        .textContent()
    )?.trim() ?? '';
  expect(secret).toMatch(/^[0-9a-f]{64}$/);

  await request.post(`${MOCK}/__mock/files`, {
    data: { 'docs/index.md': '# Handbook\n\nRewritten by a push.' },
  });
  const body = JSON.stringify({
    ref: 'refs/heads/main',
    commits: [{ modified: ['docs/index.md'] }],
  });
  const path = new URL(hookUrl).pathname;
  const sign = (key: string) => `sha256=${createHmac('sha256', key).update(body).digest('hex')}`;
  const headers = { 'content-type': 'application/json', 'x-github-event': 'push' };

  const forged = await request.post(path, {
    data: body,
    headers: { ...headers, 'x-hub-signature-256': sign('not-the-secret') },
  });
  expect(forged.status()).toBe(404);

  const real = await request.post(path, {
    data: body,
    headers: { ...headers, 'x-hub-signature-256': sign(secret) },
  });
  expect(real.status()).toBe(202);

  await expect(async () => {
    await page.goto(`${projectPath}/pages`);
    await page.getByRole('main').getByRole('link', { name: 'Handbook' }).click();
    await expect(page.locator('.bn-editor')).toContainText('Rewritten by a push.', {
      timeout: 2_000,
    });
  }).toPass({ timeout: 30_000 });
});

test('edits to a synced page are committed back, and a newer push is not lost', async ({
  request,
}) => {
  await page.goto(`${projectPath}/pages`);
  await page.getByRole('main').getByRole('link', { name: 'Handbook' }).click();
  await expect(page.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });
  await page.locator('.bn-editor').getByText('Rewritten by a push.').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' Edited in radiona.');
  await expect(page.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });

  await page.getByRole('button', { name: 'Commit to GitHub' }).click();
  const dialog = page.getByRole('dialog', { name: 'Commit to GitHub' });
  await dialog.getByRole('button', { name: 'Commit', exact: true }).click();
  await expect(dialog).toBeHidden();
  const file = async () =>
    (await (await request.get(`${MOCK}/__mock/file?path=docs/index.md`)).json()).text as string;
  expect(await file()).toContain('# Handbook');
  expect(await file()).toContain('Edited in radiona.');

  // Someone pushes to the file; committing again must not silently replace it.
  await request.post(`${MOCK}/__mock/files`, {
    data: { 'docs/index.md': '# Handbook\n\nTheirs.' },
  });
  await page.getByRole('button', { name: 'Commit to GitHub' }).click();
  await dialog.getByRole('button', { name: 'Commit', exact: true }).click();
  await expect(dialog).toContainText('changed on GitHub since the last sync');
  expect(await file()).toContain('Theirs.');
  await dialog.getByLabel('Overwrite the newer version on GitHub').check();
  await dialog.getByRole('button', { name: 'Commit', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(await file()).toContain('Edited in radiona.');
});

test('code from the repository goes into a document, pinned to a commit', async () => {
  await page.goto(`${projectPath}/pages`);
  await page.getByRole('main').getByRole('button', { name: 'New document' }).first().click();
  await page.waitForURL(/\/pages\/[0-9a-f-]{36}/);
  await expect(page.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });

  await page.locator('.bn-editor [contenteditable="true"], .bn-editor').first().click();
  await page.keyboard.type('/repository');
  await page.getByText('Code from a repository').click();

  const picker = page.getByRole('dialog', { name: 'Code from a repository' });
  await picker.getByLabel('Search files').fill('price');
  await picker.getByRole('button', { name: 'src/price.ts' }).click();
  await picker.getByLabel('From line').fill('3');
  await picker.getByLabel('To line').fill('5');
  await picker.getByRole('button', { name: 'Insert 3 lines' }).click();

  const block = page.locator('.bn-editor .radiona-coderef');
  await expect(block).toContainText('acme/site · src/price.ts · L3–5');
  await expect(block).toContainText('export function gross');
  await expect(block).not.toContainText('VAT = 0.25');
  await expect(block.getByRole('link')).toHaveAttribute(
    'href',
    /^https:\/\/github\.com\/acme\/site\/blob\/[0-9a-f]{40}\/src\/price\.ts#L3-L5$/,
  );
});

test('a client guest never reaches repository settings', async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.22' },
  });
  const guest = await context.newPage();
  await login(guest, GUEST.email, GUEST.password);
  await guest.goto(`${projectPath}/code`);
  await expect(guest).toHaveURL(/\/portal/);
  await guest.goto('/settings/github');
  await expect(guest).not.toHaveURL(/\/settings\/github/);
  await context.close();
});
