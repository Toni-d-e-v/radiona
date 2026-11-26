import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

/** Layout and flow checks from the UI review. Runs against the demo seed. */
let page: Page;

test.describe.configure({ mode: 'default', timeout: 60_000 });

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.77.0.1' },
  });
  page = await context.newPage();
  await login(page, 'owner@example.com', 'password123');
});

async function createInvoice(line: string, price: string): Promise<void> {
  await page.goto('/invoices');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'New invoice' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Client').selectOption({ label: 'Acme Inc' });
  await dialog.getByLabel('Line description').fill(line);
  await dialog.getByLabel('Line price').fill(price);
  await dialog.getByRole('button', { name: 'Create draft' }).click();
  await page.waitForURL(/\/invoices\/[0-9a-f-]{36}/);
  await page.waitForLoadState('networkidle');
}

test('the new-invoice total follows what is typed', async () => {
  await page.goto('/invoices');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'New invoice' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Client').selectOption({ label: 'Acme Inc' });
  // Other suites change the default currency.
  await dialog.getByLabel('Currency').selectOption('USD');
  await dialog.getByLabel('Line quantity').fill('2');
  await dialog.getByLabel('Line price').fill('1000');
  await dialog.getByLabel('Tax %').fill('25');
  await expect(dialog).toContainText('$2,500.00');
});

test('status tabs filter invoices, and bulk changes apply to the selection', async () => {
  await createInvoice('Tabs check', '10');
  const number =
    /INV-\d+/.exec(await page.getByRole('heading', { name: /^Invoice INV/ }).innerText())?.[0] ??
    '';
  expect(number).not.toBe('');

  const tabs = page.getByRole('navigation', { name: 'Invoice status' });
  const row = page.locator('tr', { hasText: number });
  await page.goto('/invoices');
  await page.waitForLoadState('networkidle');
  await tabs.getByRole('link', { name: /^Paid/ }).click();
  await page.waitForURL(/status=paid/);
  await expect(row).toHaveCount(0);

  await tabs.getByRole('link', { name: /^Draft/ }).click();
  await page.waitForURL(/status=draft/);
  await row.getByLabel(`Select ${number}`).check();
  await page.getByLabel('Change selected invoices').selectOption('sent');
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(row).toHaveCount(0);

  await tabs.getByRole('link', { name: /^Awaiting payment/ }).click();
  await expect(row).toBeVisible();
});

test('voiding asks first and lives in the menu', async () => {
  await createInvoice('Void check', '10');
  await page.getByRole('main').getByLabel('More actions').click();
  await page.getByRole('menuitem', { name: 'Void invoice' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Void invoice' }).click();
  await expect(page.getByRole('main').getByText('Void', { exact: true })).toBeVisible();
});

test('a template is made, previewed and used from the templates page', async () => {
  await page.goto('/settings/templates');
  await page.waitForURL(/\/templates$/);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'New template' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Copy from project')
    .selectOption({ label: 'Website Redesign (Acme Inc)' });
  await dialog.getByLabel('Template name').fill('Site starter');
  await dialog.getByRole('button', { name: 'Save template' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const card = page.locator('li', {
    has: page.getByRole('heading', { name: 'Site starter', exact: true }),
  });
  await expect(card).toContainText('Client kickoff');
  await card.getByRole('button', { name: 'Use template Site starter' }).click();
  await dialog.getByLabel('New project name').fill('Started here');
  await dialog.getByRole('button', { name: 'Create project' }).click();
  await page.waitForURL(/\/projects\//);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Started here');
});

test('no page scrolls sideways on a phone', async () => {
  await page.goto('/dashboard');
  const href = await page
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign Acme Inc/ })
    .first()
    .getAttribute('href');
  expect(href).toBeTruthy();

  await page.setViewportSize({ width: 375, height: 800 });
  const paths = [
    '/dashboard',
    '/dashboard/tasks',
    '/dashboard/time',
    '/clients',
    '/invoices',
    '/templates',
    '/settings/organization',
    '/settings/members',
    '/settings/smtp',
    ...['', '/tasks', '/time', '/members', '/files', '/pages'].map((path) => `${href}${path}`),
  ];
  for (const path of paths) {
    await page.goto(path);
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(extra, path).toBeLessThanOrEqual(0);
  }
});

test('the editor sits on the page in either theme and opens without a token round trip', async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/dashboard');
  const href = await page
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign Acme Inc/ })
    .first()
    .getAttribute('href');
  await page.goto(`${href}/pages`);
  await page.waitForLoadState('networkidle');

  const tokenRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/collab/token')) tokenRequests.push(request.url());
  });
  await page
    .getByRole('main')
    .getByRole('link', { name: /Client kickoff/ })
    .click();
  await expect(page.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });
  expect(tokenRequests).toEqual([]);

  for (const theme of ['dark', 'light']) {
    await page.evaluate(
      (value) => document.documentElement.setAttribute('data-theme', value),
      theme,
    );
    await expect(page.locator('.bn-container.radiona-editor')).toHaveAttribute(
      'data-color-scheme',
      theme,
    );
    await expect(page.locator('.bn-editor')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
});
