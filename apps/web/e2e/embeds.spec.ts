import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * Invoices and time reports inside documents (build-plan Phase 14), against the
 * demo seed. The block stores ids only; every reader gets what they may see.
 */
const OWNER = { email: 'owner@example.com', password: 'password123' };
const GUEST = { email: 'guest@example.com', password: 'guestpass1' };

test.describe.configure({ mode: 'serial', timeout: 90_000 });

let owner: Page;
let projectPath = '';
let invoicePath = '';
let invoiceNumber = '';
let pageId = '';

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.31' },
  });
  owner = await context.newPage();
  await login(owner, OWNER.email, OWNER.password);
  await owner.goto('/dashboard');
  const href = await owner
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  projectPath = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  expect(projectPath).not.toBe('');
});

test('time is logged and invoiced as a draft', async () => {
  await owner.goto(`${projectPath}/time`);
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Add entry' }).first().click();
  const dialog = owner.getByRole('dialog');
  await dialog.getByLabel('Description').fill('Design review');
  await dialog.getByLabel('Hours').fill('2');
  await dialog.getByRole('button', { name: 'Add entry' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);

  await owner.goto('/invoices');
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Invoice Website Redesign' }).click();
  // The seed has no rates, so give the invoice a priced line of its own.
  const invoiceDialog = owner.getByRole('dialog');
  await invoiceDialog.getByRole('button', { name: 'Add line' }).click();
  await invoiceDialog.getByLabel('Line description').last().fill('Hosting');
  await invoiceDialog.getByLabel('Line price').last().fill('50');
  await invoiceDialog.getByRole('button', { name: 'Create draft' }).click();
  await owner.waitForURL(/\/invoices\/[0-9a-f-]{36}/);
  invoicePath = new URL(owner.url()).pathname;
});

test('the owner places the invoice and a time report in a client page', async ({ request }) => {
  // A client-visible page, made through the API so the test doesn't depend on menus.
  await owner.goto('/settings/account');
  const form = owner
    .locator('form')
    .filter({ has: owner.getByRole('button', { name: 'Create token' }) });
  await form.getByLabel('Name').fill('embeds e2e');
  await form.getByRole('button', { name: 'Create token' }).click();
  const token = await owner.getByLabel('New API token').inputValue();
  const res = await request.post(`/api/v1${projectPath}/pages`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { title: 'Status for Acme', visibility: 'client', markdown: 'Weekly status.' },
  });
  expect(res.status()).toBe(200);
  pageId = (await res.json()).id;

  await owner.goto(`${projectPath}/pages/${pageId}`);
  await expect(owner.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });
  await owner.locator('.bn-editor').getByText('Weekly status.').click();
  await owner.keyboard.press('End');
  await owner.keyboard.press('Enter');
  await owner.keyboard.type('/invoice');
  await owner.getByText('One of the client’s invoices').click();
  const picker = owner.getByRole('dialog', { name: 'Invoice' });
  const choice = picker.getByRole('button').filter({ hasText: 'Draft' }).first();
  invoiceNumber = (await choice.locator('.font-mono').textContent())?.trim() ?? '';
  expect(invoiceNumber).not.toBe('');
  await choice.click();

  const invoice = owner.locator('.bn-editor .radiona-embed-invoice');
  await expect(invoice).toContainText(`Invoice ${invoiceNumber}`);
  await expect(invoice).toContainText('Draft');

  await owner.keyboard.press('Enter');
  await owner.keyboard.type('/time report');
  await owner.getByText('Hours logged on this project').click();
  const report = owner.locator('.bn-editor .radiona-embed-time');
  await expect(report).toContainText('2h');
  await owner.locator('.bn-editor .radiona-embed-controls').getByLabel('By').selectOption('user');
  await expect(report).toContainText('Demo Owner');
  // Give the collab server a moment to store the snapshot.
  await expect(owner.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });
});

test('the client sees hours without names, and no draft invoice', async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.32' },
  });
  const guest = await context.newPage();
  await login(guest, GUEST.email, GUEST.password);

  await expect(async () => {
    await guest.goto(`/portal/pages/${pageId}`);
    await expect(guest.locator('.radiona-embed-time')).toContainText('2h', { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  const main = guest.getByRole('main');
  await expect(main).not.toContainText('Demo Owner');
  await expect(main).not.toContainText(invoiceNumber);
  await expect(main).toContainText('Not available here.');

  // Once the invoice is sent, it shows up for the client.
  await owner.goto(invoicePath);
  await owner.getByRole('button', { name: 'Mark as sent' }).click();
  await expect(owner.getByRole('button', { name: 'Mark as paid' })).toBeVisible();

  await guest.reload();
  await expect(guest.locator('.radiona-embed-invoice')).toContainText(`Invoice ${invoiceNumber}`);
  // The client's copy links nowhere inside the staff app.
  await expect(guest.locator('.radiona-embed-invoice a')).toHaveCount(0);
  await context.close();
});
