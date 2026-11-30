import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

/** Hours, default rates, and invoices that fill themselves from tracked time. */
let page: Page;
let projectUrl: string;

test.describe.configure({ mode: 'serial', timeout: 60_000 });

const day = (offset: number): string =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

async function logTime(description: string, hours: string, date = day(0)): Promise<void> {
  await page.goto(`${projectUrl}/time`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add entry' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Description').fill(description);
  await dialog.getByLabel('Hours').fill(hours);
  await dialog.getByLabel('Date').fill(date);
  await dialog.getByRole('button', { name: 'Add entry' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

const entry = (description: string) => page.getByRole('listitem').filter({ hasText: description });

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.78.0.1' },
  });
  page = await context.newPage();
  await login(page, 'owner@example.com', 'password123');

  // A client of its own, so other suites' time can't get in and this can't leak out.
  await page.goto('/clients');
  await page.waitForLoadState('networkidle');
  await page.getByRole('main').getByRole('button', { name: 'New client' }).click();
  await page.getByLabel('Client name').fill('Billing client');
  await page.getByRole('button', { name: 'Create client' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/clients');
  await page
    .getByRole('main')
    .getByRole('link', { name: /Billing client/ })
    .click();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByRole('dialog').getByLabel('Project name').fill('Billing check');
  await page.getByRole('dialog').getByRole('button', { name: 'Create project' }).click();
  await page.waitForURL(/\/projects\/[0-9a-f-]{36}/);
  projectUrl = new URL(page.url()).pathname;
});

test.afterAll(async () => {
  await page.goto('/settings/organization');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Default hourly rate').fill('');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Organization saved.')).toBeVisible();
});

test('a default rate is set once and applies to new entries', async () => {
  await page.goto('/settings/organization');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Default currency').selectOption('USD');
  await page.getByLabel('Default hourly rate').fill('60,50');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Organization saved.')).toBeVisible();

  await logTime('Default rate', '1:30');
  await expect(entry('Default rate')).toContainText('$60.50/h');
  await expect(entry('Default rate')).toContainText('1h 30m');
});

test('hours accept the usual spellings and refuse nonsense', async () => {
  await page.goto(`${projectUrl}/time`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add entry' }).first().click();
  const dialog = page.getByRole('dialog');
  for (const [typed, reads] of [
    ['2,5', '= 2h 30m'],
    ['45m', '= 45m'],
    ['1:40', '= 1h 40m'],
  ] as const) {
    await dialog.getByLabel('Hours').fill(typed);
    await expect(dialog).toContainText(reads);
  }
  await dialog.getByLabel('Hours').fill('soon');
  await dialog.getByRole('button', { name: 'Add entry' }).click();
  await expect(dialog).toContainText('Enter the time in hours');
});

test('a project rate overrides the default', async () => {
  await page.goto(projectUrl);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Edit project' }).click();
  await page.getByRole('dialog').getByLabel('Hourly rate').fill('100');
  await page.getByRole('button', { name: 'Save project' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await logTime('Project rate', '2');
  await expect(entry('Project rate')).toContainText('$100.00/h');
  // Already logged work keeps the price it was logged at.
  await expect(entry('Default rate')).toContainText('$60.50/h');
});

test('an invoice fills itself with the time of one project and period', async () => {
  await logTime('Old work', '3', day(-40));

  await page.goto('/invoices');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Invoice Billing check' }).click();
  const dialog = page.getByRole('dialog');
  // 1.5h × 60.50 + 2h × 100 + 3h × 100
  await expect(dialog).toContainText('Total with tax $590.75');

  await dialog.getByRole('button', { name: 'Last 7 days' }).click();
  await expect(dialog).toContainText('Billing 3h 30m in 2 entries.');
  await dialog
    .getByRole('listitem')
    .filter({ hasText: 'Default rate' })
    .getByRole('checkbox')
    .uncheck();
  await expect(dialog).toContainText('Total with tax $200.00');

  await dialog.getByRole('button', { name: 'Add line' }).click();
  await dialog.getByLabel('Line description').fill('Hosting');
  await dialog.getByLabel('Line price').fill('50');
  await dialog.getByRole('button', { name: 'Create draft' }).click();
  await page.waitForURL(/\/invoices\/[0-9a-f-]{36}/);
  const main = page.getByRole('main');
  await expect(main).toContainText('Project rate');
  await expect(main).toContainText('Hosting');
  await expect(main).toContainText('$250.00');
  await expect(main).not.toContainText('Old work');

  // Only what was billed is marked as billed.
  await page.goto(`${projectUrl}/time`);
  await expect(entry('Project rate')).toContainText('Invoiced');
  await expect(entry('Old work')).toContainText('Billable');
  await expect(entry('Default rate')).toContainText('Billable');
});

test('a fixed number of hours bills at the project rate', async () => {
  await page.goto('/invoices');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Invoice Billing check' }).click();
  const dialog = page.getByRole('dialog');
  // 1.5h × 60.50 + 3h × 100 still unbilled.
  await expect(dialog).toContainText('Total with tax $390.75');

  await dialog.getByRole('button', { name: 'Add hours' }).click();
  await expect(dialog.getByLabel('Line price')).toHaveValue('100.00');
  await dialog.getByLabel('Hours', { exact: true }).fill('20');
  await expect(dialog).toContainText('Total with tax $2,390.75');
  await dialog.getByRole('button', { name: 'Create draft' }).click();
  await page.waitForURL(/\/invoices\/[0-9a-f-]{36}/);
  await expect(page.getByRole('main')).toContainText('$2,390.75');
});

test('a draft can be edited, and removed time becomes billable again', async () => {
  await page.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  // Lines keep their order: tracked time by date, then the fixed hours.
  await expect(dialog.getByLabel('Line description').first()).toHaveValue('Old work');
  await dialog.getByRole('button', { name: 'Remove line' }).first().click();
  await expect(dialog).toContainText('1 tracked line removed');
  await dialog.getByLabel('Line description').last().fill('Retainer, November');
  await dialog.getByLabel('Tax %').fill('25');
  // 90.75 + 2000, plus 25% tax.
  await expect(dialog).toContainText('Total with tax $2,613.44');
  await dialog.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const main = page.getByRole('main');
  await expect(main).toContainText('Retainer, November');
  await expect(main).not.toContainText('Old work');
  await expect(main).toContainText('Tax (25%)');
  await expect(main).toContainText('$2,613.44');

  await page.goto(`${projectUrl}/time`);
  await expect(entry('Old work')).toContainText('Billable');
  await expect(entry('Default rate')).toContainText('Invoiced');
});
