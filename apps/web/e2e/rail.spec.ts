import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** The rail's shortcuts and quick find, against the demo seed. */
test('a pinned project stays on top, and ⌘K finds it', async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.51' },
  });
  const page = await context.newPage();
  await login(page, 'owner@example.com', 'password123');

  const tree = page.getByRole('navigation', { name: 'Clients and projects' });
  await expect(async () => {
    const expand = tree.getByRole('button', { name: 'Expand Acme Inc' });
    if (await expand.isVisible().catch(() => false)) await expand.click();
    await expect(tree.getByRole('button', { name: 'Pin Website Redesign' })).toBeAttached({
      timeout: 2_000,
    });
  }).toPass({ timeout: 20_000 });
  await tree.getByRole('button', { name: 'Pin Website Redesign' }).click({ force: true });
  const pinned = page.getByRole('region', { name: 'Pinned projects' });
  await expect(pinned.getByRole('link', { name: /Website Redesign/ })).toBeVisible();

  // Survives a reload: it's a place, not a state.
  await page.reload();
  await expect(pinned.getByRole('link', { name: /Website Redesign/ })).toBeVisible();

  await page.keyboard.press('ControlOrMeta+k');
  const palette = page.getByRole('dialog', { name: 'Quick find' });
  await palette.getByLabel('Find').fill('redesign');
  await expect(palette.getByRole('option', { name: /Website Redesign/ }).first()).toBeVisible();
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/);
  await expect(palette).toBeHidden();
  await context.close();
});
