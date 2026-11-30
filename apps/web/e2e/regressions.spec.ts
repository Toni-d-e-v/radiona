import { expect, test, type Browser, type Page } from '@playwright/test';
import { login } from './helpers';

/** One test per defect found in the November 2026 review. Runs against the demo seed. */
let owner: Page;
let guest: Page;
let outsider: Page;
let projectUrl: string;

async function signedIn(browser: Browser, email: string, password: string): Promise<Page> {
  const context = await browser.newContext({
    // Keep this suite out of the per-IP login limit the auth tests exercise.
    extraHTTPHeaders: { 'x-forwarded-for': `10.9.${email.length}.1` },
  });
  const page = await context.newPage();
  await login(page, email, password);
  return page;
}

async function openTasks(page: Page): Promise<void> {
  await page.goto(`${projectUrl}/tasks`);
  await expect(page.getByLabel('New task')).toBeVisible();
  await page.waitForLoadState('networkidle');
}

async function addTask(page: Page, title: string): Promise<void> {
  const composer = page.getByLabel('New task');
  await composer.fill(title);
  await composer.press('Enter');
  await expect(page.locator('tr', { hasText: title })).toBeVisible();
}

async function newDocument(page: Page, title: string): Promise<string> {
  await page.goto(`${projectUrl}/pages`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('main').getByRole('button', { name: 'New document' }).first().click();
  await page.waitForURL(/\/pages\/[0-9a-f-]{36}/);
  await page.getByLabel('Page title').fill(title);
  await page.getByLabel('Page title').press('Enter');
  await expect(page.getByRole('navigation', { name: 'Clients and projects' })).toContainText(title);
  return page.url();
}

const editorSaved = (page: Page) =>
  expect(page.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });

test.describe.configure({ mode: 'default', timeout: 40_000 });

test.beforeAll(async ({ browser }) => {
  owner = await signedIn(browser, 'owner@example.com', 'password123');
  guest = await signedIn(browser, 'guest@example.com', 'guestpass1');
  outsider = await signedIn(browser, 'outsider@example.com', 'password123');
  await owner.goto('/dashboard');
  const href = await owner
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .last()
    .getAttribute('href');
  projectUrl = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  expect(projectUrl).not.toBe('');
});

test('staff outside a project receive none of its data', async () => {
  for (const section of ['', '/activity', '/files', '/members', '/tasks', '/time', '/pages']) {
    const body = await (await outsider.request.get(projectUrl + section)).text();
    for (const secret of ['Marketing site refresh', 'Audit current site', 'guest@example.com']) {
      expect(body, `${section} leaked ${secret}`).not.toContain(secret);
    }
  }
});

test('malformed ids are not found instead of crashing', async () => {
  for (const path of [
    '/projects/nope',
    '/clients/nope',
    '/invoices/nope',
    `${projectUrl}/pages/x`,
  ]) {
    const response = await owner.goto(path);
    expect(response?.status()).toBe(404);
    await expect(owner.getByText('Something broke')).toHaveCount(0);
    await expect(
      owner.getByRole('heading', { name: /not found|doesn.t exist|find/i }),
    ).toBeVisible();
  }
  expect((await owner.request.get('/api/files/nope')).status()).toBe(404);
  await owner.goto('/invoices?client=nope');
  await expect(owner.getByText('Nothing matches')).toBeVisible();
});

test('refreshing a page always lands', async () => {
  // An app-wide loading boundary used to strand refreshes and redirects at random.
  for (let i = 0; i < 6; i += 1) {
    await owner.goto(`${projectUrl}/pages`);
    await owner.waitForLoadState('networkidle');
    await owner.evaluate(() => {
      (window as unknown as { next: { router: { refresh(): void } } }).next.router.refresh();
    });
    await owner.waitForTimeout(500);
    await owner
      .getByRole('main')
      .getByRole('link', { name: /^Tasks/ })
      .click();
    await expect(owner).toHaveURL(/\/tasks$/);
  }
});

test('text typed in a document survives a reload', async () => {
  const url = await newDocument(owner, 'Editor check');
  await editorSaved(owner);
  await owner.locator('.bn-editor').click();
  await owner.keyboard.type('findme <svg/onload=window.__xss=1> survives');
  await editorSaved(owner);
  await owner.waitForTimeout(3000);
  await owner.goto('/dashboard');
  await owner.goto(url);
  await expect(owner.locator('.bn-editor')).toContainText('survives');
});

test('creating a document does not report a false failure', async () => {
  await owner.goto(projectUrl);
  await owner.waitForLoadState('networkidle');
  await owner
    .getByRole('navigation', { name: 'Clients and projects' })
    .getByLabel('New document')
    .click();
  await owner.waitForURL(/\/pages\//);
  await owner.waitForTimeout(1000);
  await expect(owner.getByText('That didn’t save')).toHaveCount(0);
});

test('search shows markup as text and never runs it', async () => {
  await expect(async () => {
    await owner.goto('/search?q=findme');
    await expect(owner.getByText('<svg/onload=window.__xss=1>')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  expect(await owner.evaluate(() => '__xss' in window)).toBe(false);
});

test('a snapshot-only page opens with its text instead of blank', async () => {
  await owner.goto(`${projectUrl}/pages`);
  await owner
    .getByRole('main')
    .getByRole('link', { name: /Client kickoff/ })
    .click();
  await expect(owner.locator('.bn-editor')).toContainText('Here is the plan', { timeout: 15_000 });
});

test('a public page keeps its password, hides its metadata, and dies when archived', async ({
  browser,
}) => {
  const url = await newDocument(owner, 'Locked page');
  await editorSaved(owner);
  await owner.locator('.bn-editor').click();
  await owner.keyboard.type('CONFIDENTIALBODY');
  await editorSaved(owner);
  await owner.waitForTimeout(3000);

  await owner.getByRole('button', { name: 'Share', exact: true }).click();
  await owner.getByLabel('Password').fill('hunter22');
  await owner.getByRole('button', { name: 'Publish document' }).click();
  const link = owner.getByRole('dialog').getByRole('link');
  await expect(link).toBeVisible();
  const path = new URL((await link.getAttribute('href')) ?? '').pathname;

  // "Update link" with the password left blank must not remove it.
  await owner.getByRole('button', { name: 'Update link' }).click();
  await owner.waitForTimeout(1500);
  const anon = await (await browser.newContext()).newPage();
  const locked = await (await anon.request.get(path)).text();
  expect(locked).not.toContain('CONFIDENTIALBODY');
  expect(locked).not.toContain('Locked page');
  await anon.goto(path);
  await anon.locator('input[name=password]').fill('hunter22');
  await anon.getByRole('button', { name: 'View page' }).click();
  await expect(anon.getByText('CONFIDENTIALBODY')).toBeVisible();

  await owner.goto(url);
  await editorSaved(owner);
  await owner.getByRole('main').getByLabel('More actions').click();
  await owner.getByRole('menuitem', { name: 'Archive document' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'Archive document' }).click();
  await owner.waitForURL((u) => u.pathname === projectUrl);
  await anon.goto(path);
  await expect(anon.getByRole('heading', { name: 'Page unavailable' })).toBeVisible();

  await owner.goto(`${projectUrl}/pages?archived=1`);
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Restore' }).first().click();
  await expect(owner.getByText('Document restored.')).toBeVisible();
  await owner.goto(`${projectUrl}/pages`);
  await expect(owner.getByRole('main').getByText('Locked page')).toBeVisible();
});

test('visibility can be changed from the keyboard', async () => {
  await newDocument(owner, 'Keyboard doc');
  await editorSaved(owner);
  const gauge = owner.getByRole('main').getByRole('button', { name: /internal/i });
  await gauge.focus();
  await owner.keyboard.press('Enter');
  await expect(owner.getByRole('menuitem', { name: /client/i }).first()).toBeVisible();
  // Keys pressed before the menu has taken focus go nowhere.
  await expect(owner.getByRole('menuitem').first()).toBeFocused();
  await owner.keyboard.press('End');
  await owner.keyboard.press('ArrowUp');
  await owner.keyboard.press('Enter');
  await expect(
    owner
      .getByRole('main')
      .getByRole('button', { name: /Visibility: Client|client/i })
      .first(),
  ).toBeVisible();
  await expect(owner.getByText('Visibility set to client.')).toBeVisible();
});

test('tasks can be typed in a run, and the panel follows the task', async () => {
  await openTasks(owner);
  for (const title of ['Run one', 'Run two', 'Run three']) await addTask(owner, title);
  await expect(owner.getByLabel('New task')).toBeFocused();

  await owner.getByRole('button', { name: 'Run one', exact: true }).first().click();
  await expect(owner.getByRole('dialog').getByLabel('Title')).toHaveValue('Run one');
  await owner.getByRole('button', { name: 'Run two', exact: true }).first().click();
  await expect(owner.getByRole('dialog').getByLabel('Title')).toHaveValue('Run two');

  await owner.getByRole('dialog').locator('button[aria-label^="Status"]').click();
  await owner
    .getByRole('dialog', { name: /^Status/ })
    .getByRole('button', { name: 'Blocked' })
    .click();
  await expect(owner.locator('tr', { hasText: 'Run two' })).toContainText('Blocked');
});

test('the create menu closes after adding a task', async () => {
  await owner.goto('/dashboard');
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Create', exact: true }).first().click();
  await owner.getByRole('menuitem', { name: 'New task' }).click();
  await owner.getByRole('dialog').getByLabel('Task', { exact: true }).fill('From the menu');
  await owner.getByRole('button', { name: 'Create task' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);
});

test('time entries delete, and deleting a draft invoice frees its time', async () => {
  await owner.goto(`${projectUrl}/time`);
  await owner.waitForLoadState('networkidle');
  const log = async (name: string, rate: string) => {
    await owner.getByRole('button', { name: 'Add entry' }).first().click();
    const dialog = owner.getByRole('dialog');
    await dialog.getByLabel('Description').fill(name);
    await dialog.getByLabel('Hours').fill('1');
    await dialog.getByLabel('Rate per hour').fill(rate);
    await dialog.getByRole('button', { name: 'Add entry' }).click();
    await expect(owner.getByRole('listitem').filter({ hasText: name })).toBeVisible();
    await expect(owner.getByRole('dialog')).toHaveCount(0);
  };
  const invoiceTime = async () => {
    await owner.getByRole('button', { name: 'Invoice billable time' }).click();
    await owner.getByRole('dialog').getByRole('button', { name: 'Create draft' }).click();
    await owner.waitForURL(/\/invoices\/[0-9a-f-]{36}/);
  };
  await log('No rate', '');
  await expect(owner.getByText(/1 entry has no hourly rate/)).toBeVisible();

  await owner.getByRole('button', { name: 'Edit time entry' }).first().click();
  await owner.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await owner.getByRole('button', { name: 'Delete entry' }).click();
  await expect(owner.getByText('No rate', { exact: true })).toHaveCount(0);

  await log('Dizajn č', '80');
  await invoiceTime();
  await owner.waitForLoadState('networkidle');
  const pdf = await owner.request.get(`${owner.url()}/pdf`);
  expect(pdf.status()).toBe(200);

  const heading = await owner.getByRole('heading', { name: /^Invoice INV/ }).innerText();
  const number = heading.replace('Invoice ', '');
  await owner.getByRole('main').getByLabel('More actions').click();
  await owner.getByRole('menuitem', { name: 'Delete draft' }).click();
  const confirm = owner.getByRole('dialog').getByRole('button', { name: 'Delete draft' });
  await expect(confirm).toBeDisabled();
  await owner.getByRole('dialog').getByRole('textbox').fill(number);
  await confirm.click();
  await owner.waitForURL(/\/invoices$/);

  // The hour is billable again, and the next number does not collide.
  await owner.goto(`${projectUrl}/time`);
  await owner.waitForLoadState('networkidle');
  await invoiceTime();
  await expect(owner.getByRole('main')).toContainText('$80.00');
});

test('a manual invoice can be created', async () => {
  await owner.goto('/invoices');
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'New invoice' }).click();
  await owner.getByRole('dialog').getByLabel('Client').selectOption({ label: 'Acme Inc' });
  await owner.getByLabel('Line description').fill('Retainer');
  await owner.getByLabel('Line price').fill('1000');
  await owner.getByLabel('Tax %').fill('25');
  await owner.getByRole('button', { name: 'Create draft' }).click();
  await owner.waitForURL(/\/invoices\//);
  await expect(owner.getByRole('main')).toContainText('$1,250.00');
});

test('files with non-Latin names download, and guests get only shared ones', async () => {
  const upload = await owner.request.post('/api/files', {
    multipart: {
      projectId: projectUrl.split('/').pop() ?? '',
      file: { name: 'ponuda-čšž.txt', mimeType: 'text/plain', buffer: Buffer.from('bok') },
    },
  });
  const { id } = await upload.json();
  expect((await owner.request.get(`/api/files/${id}`)).status()).toBe(200);
  expect((await guest.request.get(`/api/files/${id}`)).status()).toBe(404);

  await owner.goto(`${projectUrl}/files`);
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: /^Share ponuda/ }).click();
  await expect(owner.getByRole('button', { name: /^Hide ponuda/ })).toBeVisible();
  expect((await guest.request.get(`/api/files/${id}`)).status()).toBe(200);
  expect((await outsider.request.get(`/api/files/${id}`)).status()).toBe(404);
});

test('guests comment in the portal and staff reply; the guest is notified', async () => {
  await guest.goto('/portal');
  await guest.getByRole('link', { name: /Website Redesign/ }).click();
  await guest.getByRole('link', { name: /Audit current site/ }).click();
  await guest.waitForLoadState('networkidle');
  await guest.getByLabel('Comment').fill('Question from the client');
  await guest.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(guest.getByText('Question from the client')).toBeVisible();

  await openTasks(owner);
  await owner.getByRole('button', { name: 'Audit current site' }).first().click();
  const panel = owner.getByRole('dialog').first();
  await panel.getByRole('button', { name: 'Reply' }).click();
  await panel.getByLabel('Reply').fill('Answer from staff');
  await panel.getByRole('button', { name: 'Post reply' }).click();
  await expect(panel.getByText('Answer from staff')).toBeVisible();
  // The reply form closes once the server has finished, notifications included.
  await expect(panel.getByRole('button', { name: 'Post reply' })).toHaveCount(0);

  await expect(async () => {
    await guest.goto('/portal/notifications');
    await expect(guest.getByText('Someone replied to your comment')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
});

test('a client can be invited, and only as a guest', async ({ browser }) => {
  await owner.goto(`${projectUrl}/members`);
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Invite by email' }).click();
  await owner.getByRole('dialog').getByLabel('Email').fill('new.client@example.com');
  await owner.getByRole('button', { name: 'Send invitation' }).click();
  const message = await owner.getByRole('dialog').getByRole('status').innerText();
  const path = /\/invite\/[0-9a-f]+/.exec(message)?.[0] ?? '';
  expect(path).not.toBe('');

  const client = await (
    await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.9.99.1' } })
  ).newPage();
  await client.goto(path);
  await client.getByLabel('Your name').fill('New Client');
  await client.getByLabel('Password').fill('clientpass1');
  await client.getByRole('button', { name: 'Accept and join' }).click();
  await client.waitForURL(/\/portal/);
  await expect(client.getByText('Website Redesign')).toBeVisible();
});

test('settings save, and only owners reach email settings', async () => {
  await owner.goto('/settings/organization');
  await owner.waitForLoadState('networkidle');
  await owner.getByLabel('Default currency').selectOption('EUR');
  await owner.getByRole('button', { name: 'Save' }).click();
  await expect(owner.getByText('Organization saved.')).toBeVisible();
  for (const tab of ['branding', 'members', 'smtp']) {
    await owner.goto(`/settings/${tab}`);
    await expect(owner.getByRole('heading', { level: 1 })).toBeVisible();
    await outsider.goto(`/settings/${tab}`);
    await expect(outsider).toHaveURL(/\/dashboard/);
  }
});

test('changing a role takes effect without signing in again', async () => {
  await owner.goto('/settings/members');
  await owner.waitForLoadState('networkidle');
  await owner.getByLabel('Role of Otto Outsider').selectOption('admin');
  await expect(owner.getByText('Otto Outsider is now admin.')).toBeVisible();
  await outsider.goto('/invoices');
  await expect(outsider).toHaveURL(/\/invoices/);
  await owner.getByLabel('Role of Otto Outsider').selectOption('member');
  await expect(owner.getByText('Otto Outsider is now member.')).toBeVisible();
  await outsider.goto('/invoices');
  await expect(outsider).toHaveURL(/\/dashboard/);
});

test('a project and a client can be edited, archived and restored', async () => {
  await owner.goto(projectUrl);
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Edit project' }).click();
  await owner.getByLabel('Status').selectOption('on_hold');
  await owner.getByRole('button', { name: 'Save project' }).click();
  await expect(owner.getByRole('main').getByText('On hold')).toBeVisible();

  await owner.goto('/clients');
  await owner
    .getByRole('main')
    .getByRole('link', { name: /Acme Inc/ })
    .click();
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('main').getByLabel('More actions').click();
  await owner.getByRole('menuitem', { name: 'Archive', exact: true }).click();
  await owner.getByRole('button', { name: 'Archive client' }).click();
  await owner.waitForURL(/\/clients$/);
  await guest.goto('/portal');
  await expect(guest.getByText('Website Redesign')).toHaveCount(0);
  await owner.goto('/dashboard');
  await expect(owner.getByRole('main').getByText('Website Redesign')).toHaveCount(0);

  await owner.goto('/clients?archived=1');
  await owner
    .getByRole('main')
    .getByRole('link', { name: /Acme Inc/ })
    .click();
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Restore' }).click();
  await expect(owner.getByRole('button', { name: 'New project' })).toBeVisible();
});

test('a template keeps document text and task order', async () => {
  await owner.goto(projectUrl);
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Save as template' }).click();
  await owner.getByLabel('Template name').fill('Blueprint');
  await owner.getByRole('button', { name: 'Save template' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);

  await owner.goto('/clients');
  await owner
    .getByRole('main')
    .getByRole('link', { name: /Acme Inc/ })
    .click();
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'From template' }).click();
  await owner.getByRole('dialog').getByLabel('Template').selectOption({ label: 'Blueprint' });
  await owner.getByLabel('New project name').fill('Cloned');
  await owner.getByRole('button', { name: 'Create project' }).click();
  await owner.waitForURL((u) => u.pathname.startsWith('/projects/') && u.pathname !== projectUrl);
  const clone = new URL(owner.url()).pathname;

  await owner.goto(`${clone}/pages`);
  await owner
    .getByRole('main')
    .getByRole('link', { name: /Editor check/ })
    .click();
  await expect(owner.locator('.bn-editor')).toContainText('survives', { timeout: 15_000 });

  await owner.goto(`${clone}/tasks`);
  await owner.getByRole('tab', { name: 'Board' }).click();
  const titles = await owner.locator('section[aria-label="To do"] article button').allInnerTexts();
  expect(titles.indexOf('Run one')).toBeLessThan(titles.indexOf('Run three'));
});
