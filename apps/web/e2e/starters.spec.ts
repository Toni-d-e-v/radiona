import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** A built-in starter makes a project with its documents written and its tasks in place. */
test('a project can start from a built-in template', async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.86.0.1' },
  });
  const page = await context.newPage();
  await login(page, 'owner@example.com', 'password123');

  await page.goto('/templates');
  await expect(page.getByRole('heading', { name: 'Starter templates' })).toBeVisible();
  await page.getByRole('button', { name: 'Use template Website project' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('New project name').fill('Acme new site');
  await dialog.getByRole('button', { name: /Create project/ }).click();
  await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/);

  const project = new URL(page.url()).pathname;
  await page.goto(`${project}/pages`);
  const tree = page.getByRole('tree');
  await expect(tree.getByRole('link', { name: 'Project brief', exact: true })).toBeVisible();
  await expect(tree.getByRole('link', { name: 'Launch checklist', exact: true })).toBeVisible();

  await page.goto(`${project}/tasks`);
  await expect(page.getByRole('main')).toContainText('Approve the sitemap');
});
