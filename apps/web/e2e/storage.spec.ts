import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** Settings → Storage: owner-only, and the check really writes and reads a file. */
test('the owner can save storage settings and test them', async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.79.0.1' },
  });
  const page = await context.newPage();
  await login(page, 'owner@example.com', 'password123');
  await page.goto('/settings/storage');
  await page.waitForLoadState('networkidle');

  await page.getByLabel('Keep files on').selectOption('s3');
  await expect(page.getByLabel('Bucket')).toBeVisible();
  await page.getByLabel('Keep files on').selectOption('local');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Storage settings saved.')).toBeVisible();

  await page.getByRole('button', { name: 'Test storage' }).click();
  await expect(page.getByText(/Storage works/)).toBeVisible();
});

test('a client guest can’t open storage settings', async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.79.0.2' },
  });
  const page = await context.newPage();
  await login(page, 'guest@example.com', 'guestpass1');
  await page.goto('/settings/storage');
  await expect(page).not.toHaveURL(/\/settings\/storage/);
});
