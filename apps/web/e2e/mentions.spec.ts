import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** Typing "@" suggests the people who can read the thread; picking one notifies them. */
test('mentioning the client from the suggestions notifies them', async ({ browser }) => {
  const staff = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.85.0.1' } });
  const page = await staff.newPage();
  await login(page, 'owner@example.com', 'password123');
  await page.goto('/dashboard');
  const href = await page
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  // The link may point at a tab; the project is its first two segments.
  const project = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  await page.goto(`${project}/pages`);
  await page.getByRole('tree').getByRole('link', { name: 'Client kickoff', exact: true }).click();
  await page.waitForURL(/\/pages\/[0-9a-f-]{36}/);

  const box = page.getByRole('combobox', { name: 'Comment' });
  await box.click();
  await box.pressSequentially('Please review @Ac');
  await expect(page.getByRole('option', { name: /Acme Guest/ })).toBeVisible();
  await page.keyboard.press('Enter');
  await box.pressSequentially('by Friday');
  await expect(box).toHaveValue('Please review @Acme Guest by Friday');
  await page.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(page.getByRole('main').getByText('@Acme Guest', { exact: true })).toBeVisible();

  const client = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.85.0.2' } });
  const portal = await client.newPage();
  await login(portal, 'guest@example.com', 'guestpass1');
  await portal.goto('/portal/notifications');
  await expect(portal.getByText('You were mentioned in a comment').first()).toBeVisible();
  // The client sees a name, never the raw token or anyone's email.
  await expect(portal.getByRole('main')).toContainText('Please review @Acme Guest by Friday');
});

test('mentioning someone inside a document notifies them', async ({ browser }) => {
  const staff = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.85.0.3' } });
  const page = await staff.newPage();
  await login(page, 'owner@example.com', 'password123');
  await page.goto('/dashboard');
  const href = await page
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  const project = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  await page.goto(`${project}/pages`);
  await page.getByRole('tree').getByRole('link', { name: 'Client kickoff', exact: true }).click();
  await expect(page.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });

  await page.locator('.bn-editor').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Ready for review @Acm');
  await page.getByRole('option', { name: /Acme Guest/ }).click();
  await expect(page.locator('.bn-editor .radiona-mention')).toHaveText('@Acme Guest');

  const client = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.85.0.4' } });
  const portal = await client.newPage();
  await login(portal, 'guest@example.com', 'guestpass1');
  await expect(async () => {
    await portal.goto('/portal/notifications');
    await expect(portal.getByText(/mentioned you in Client kickoff/).first()).toBeVisible({
      timeout: 1000,
    });
  }).toPass({ timeout: 10_000 });
});
