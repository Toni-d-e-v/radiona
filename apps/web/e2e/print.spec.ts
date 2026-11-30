import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** A document printed to PDF: readable by those who may read it, nobody else. */
test('a document has a print view for PDFs, behind the same access rules', async ({ browser }) => {
  const staff = await (
    await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.87.0.1' } })
  ).newPage();
  await login(staff, 'owner@example.com', 'password123');
  await staff.goto('/dashboard');
  const href = await staff
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  const project = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  await staff.goto(`${project}/pages`);
  const internal = await staff
    .getByRole('tree')
    .getByRole('link', { name: 'Internal brief', exact: true })
    .getAttribute('href');
  const pageId = /\/pages\/([0-9a-f-]{36})/.exec(internal ?? '')?.[1] ?? '';

  await staff.goto(`/print/pages/${pageId}`);
  await expect(staff.getByRole('heading', { level: 1 })).toHaveText('Internal brief');
  await expect(staff.getByRole('button', { name: 'Print or save as PDF' })).toBeVisible();

  const guest = await (
    await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.87.0.2' } })
  ).newPage();
  await login(guest, 'guest@example.com', 'guestpass1');
  const response = await guest.goto(`/print/pages/${pageId}`);
  expect(response?.status()).toBe(404);
});
