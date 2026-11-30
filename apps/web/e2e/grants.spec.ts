import { expect, test, type Browser, type Page } from '@playwright/test';
import { login } from './helpers';

/** Per-member permissions on a project, set by the owner, enforced for the member. */
async function signedIn(
  browser: Browser,
  email: string,
  password: string,
  ip: string,
): Promise<Page> {
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': ip } });
  const page = await context.newPage();
  await login(page, email, password);
  return page;
}

// Both tests share Otto's membership; later specs expect him off the project.
test.describe.configure({ mode: 'serial' });

test.afterAll(async ({ browser }) => {
  const owner = await signedIn(browser, 'owner@example.com', 'password123', '10.88.0.9');
  await owner.goto('/dashboard');
  const href = await owner
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  await owner.goto(`${/\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? ''}/members`);
  await owner.waitForLoadState('networkidle');
  const row = owner.locator('li', { hasText: 'Otto Outsider' });
  if ((await row.count()) === 0) return;
  await row.getByRole('button', { name: 'Remove', exact: true }).click();
  await owner.getByRole('button', { name: 'Remove from project' }).click();
  await expect(row).toHaveCount(0);
});

test('a member made read-only reads documents but cannot change or share them', async ({
  browser,
}) => {
  const owner = await signedIn(browser, 'owner@example.com', 'password123', '10.88.0.1');
  await owner.goto('/dashboard');
  const href = await owner
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  const project = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';

  await owner.goto(`${project}/members`);
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Add member' }).click();
  await owner
    .getByRole('dialog')
    .getByLabel('Person')
    .selectOption({ label: 'Otto Outsider — outsider@example.com' });
  await owner.getByRole('dialog').getByRole('button', { name: 'Add to project' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);

  await owner.getByRole('button', { name: 'Permissions of Otto Outsider' }).click();
  const dialog = owner.getByRole('dialog');
  await dialog.getByLabel('Edit').uncheck();
  await dialog.getByLabel('Share with the client').uncheck();
  await dialog.getByRole('button', { name: 'Save permissions' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);
  await expect(owner.getByRole('button', { name: 'Permissions of Otto Outsider' })).toContainText(
    'Custom permissions',
  );

  const member = await signedIn(browser, 'outsider@example.com', 'password123', '10.88.0.2');
  await member.goto(`${project}/pages`);
  await expect(member.getByRole('button', { name: 'New document' })).toHaveCount(0);
  await member.getByRole('tree').getByRole('link', { name: 'Internal brief', exact: true }).click();
  await member.waitForURL(/\/pages\/[0-9a-f-]{36}/);
  // The saved document, not the live editor; no visibility or archive controls.
  await expect(member.locator('article.prose-radiona')).toBeVisible();
  await expect(member.locator('.bn-editor')).toHaveCount(0);
  await expect(member.getByRole('button', { name: /Visibility/ })).toHaveCount(0);
  // And the collab server refuses a token, whatever the page shows.
  const token = await member.request.post('/api/collab/token', {
    data: { pageId: /\/pages\/([0-9a-f-]{36})/.exec(member.url())?.[1] ?? '' },
  });
  expect(token.status()).toBe(403);

  // Edit back on, share still off: Client stays out of reach.
  await owner.reload();
  await owner.getByRole('button', { name: 'Permissions of Otto Outsider' }).click();
  await owner.getByRole('dialog').getByLabel('Edit').check();
  await owner.getByRole('dialog').getByRole('button', { name: 'Save permissions' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);

  await member.reload();
  await member
    .getByRole('main')
    .getByRole('button', { name: /Visibility/ })
    .click();
  const client = member.getByRole('menuitem', { name: /Client/ });
  await expect(client).toBeDisabled();
  await expect(client).toContainText('You can’t share with the client on this project');
});

test('a member allowed to invite adds people, never as a lead', async ({ browser }) => {
  const owner = await signedIn(browser, 'owner@example.com', 'password123', '10.88.0.3');
  await owner.goto('/dashboard');
  const href = await owner
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  const project = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';

  // Otto is on the project from the test above; give him the invite grant.
  await owner.goto(`${project}/members`);
  await owner.getByRole('button', { name: 'Permissions of Otto Outsider' }).click();
  await owner.getByRole('dialog').getByLabel('Invite people').check();
  await owner.getByRole('dialog').getByRole('button', { name: 'Save permissions' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);

  const member = await signedIn(browser, 'outsider@example.com', 'password123', '10.88.0.4');
  await member.goto(`${project}/members`);
  await member.getByRole('button', { name: 'Invite by email' }).click();
  const role = member.getByRole('dialog').getByLabel('Role');
  await expect(role.locator('option')).toHaveText(['Client guest', 'Team member']);
  // No role changes or removals for someone who may only invite.
  await member.keyboard.press('Escape');
  await expect(member.getByRole('combobox', { name: /^Role of / })).toHaveCount(0);
  await expect(member.getByRole('button', { name: 'Remove', exact: true })).toHaveCount(0);
});
