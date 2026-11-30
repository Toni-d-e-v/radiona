import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** Deleting a project: owner/admin only, typed confirmation, and it is really gone. */
test('the owner can delete a project after typing its name', async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.83.0.1' },
  });
  const page = await context.newPage();
  await login(page, 'owner@example.com', 'password123');

  await page.goto('/clients');
  await page.waitForLoadState('networkidle');
  await page.getByRole('main').getByRole('button', { name: 'New client' }).click();
  await page.getByLabel('Client name').fill('Deletion client');
  await page.getByRole('button', { name: 'Create client' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/clients');
  await page
    .getByRole('main')
    .getByRole('link', { name: /Deletion client/ })
    .click();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByRole('dialog').getByLabel('Project name').fill('Short-lived');
  await page.getByRole('dialog').getByRole('button', { name: 'Create project' }).click();
  await page.waitForURL(/\/projects\/[0-9a-f-]{36}/);
  const projectUrl = new URL(page.url()).pathname;

  await page.getByRole('button', { name: 'More project actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete project' }).click();
  const confirm = page.getByRole('dialog');
  await expect(confirm.getByRole('button', { name: 'Delete project' })).toBeDisabled();
  await confirm.getByRole('textbox').fill('Short-lived');
  await confirm.getByRole('button', { name: 'Delete project' }).click();
  await page.waitForURL(/\/clients\/[0-9a-f-]{36}/);
  await expect(page.getByRole('main')).not.toContainText('Short-lived');

  const gone = await page.goto(projectUrl);
  expect(gone?.status()).toBe(404);
});
