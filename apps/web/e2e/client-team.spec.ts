import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * Assigning a team member to a whole client: every project of it, including
 * ones made later, and nothing once removed. Demo seed: the outsider is staff
 * with no projects.
 */
test.describe.configure({ mode: 'serial', timeout: 90_000 });

let owner: Page;
let outsider: Page;
let clientPath = '';
let projectPath = '';

test.beforeAll(async ({ browser }) => {
  owner = await (
    await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.71' } })
  ).newPage();
  outsider = await (
    await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.72' } })
  ).newPage();
  await login(owner, 'owner@example.com', 'password123');
  await login(outsider, 'outsider@example.com', 'password123');
  await owner.goto('/clients');
  await owner
    .getByRole('main')
    .getByRole('link', { name: /Acme Inc/ })
    .first()
    .click();
  await owner.waitForURL(/\/clients\/[0-9a-f-]{36}/);
  clientPath = new URL(owner.url()).pathname;
  const href = await owner
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  projectPath = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
});

test('before: a member sees neither the client nor its projects', async () => {
  const res = await outsider.goto(projectPath);
  expect(res?.status()).toBe(404);
  await outsider.goto('/clients');
  await expect(outsider.getByRole('main')).not.toContainText('Acme Inc');
});

test('assigned to the client, they see every project, and new ones too', async () => {
  await owner.goto(clientPath);
  const team = owner.locator('section', { has: owner.getByRole('heading', { name: 'Team' }) });
  await team
    .getByLabel('Team member')
    .selectOption({ label: 'Otto Outsider (outsider@example.com)' });
  await team.getByRole('button', { name: 'Add to client' }).click();
  await expect(team.getByRole('listitem').filter({ hasText: 'Otto Outsider' })).toBeVisible();

  const res = await outsider.goto(projectPath);
  expect(res?.status()).toBe(200);

  await owner.goto(clientPath);
  await owner.getByRole('button', { name: 'New project' }).click();
  await owner.getByRole('dialog').getByLabel('Project name').fill('Later project');
  await owner.getByRole('dialog').getByRole('button', { name: 'Create project' }).click();
  await owner.waitForURL(/\/projects\/[0-9a-f-]{36}/);
  const later = new URL(owner.url()).pathname;
  expect((await outsider.goto(later))?.status()).toBe(200);
});

test('removed from the client, they lose its projects', async () => {
  await owner.goto(clientPath);
  const team = owner.locator('section', { has: owner.getByRole('heading', { name: 'Team' }) });
  await team.getByRole('button', { name: 'Remove' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(team.getByRole('listitem').filter({ hasText: 'Otto Outsider' })).toHaveCount(0);
  expect((await outsider.goto(projectPath))?.status()).toBe(404);
});
