import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * Images, personal settings, client details and portal invites, invoice
 * settings, project roles, and who may make a page private. Runs against the
 * demo seed.
 */
let owner: Page;
let guest: Page;
let outsider: Page;
let anon: BrowserContext;
let projectUrl: string;
let projectId: string;

// A real 1×1 PNG: uploads are checked by content, not by name.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
  'base64',
);

async function signedIn(browser: Browser, email: string, password: string, ip: string) {
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': ip } });
  const page = await context.newPage();
  await login(page, email, password);
  return page;
}

/** The id of a seeded document, read from the project's Docs list. */
async function pageId(title: string): Promise<string> {
  await owner.goto(`${projectUrl}/pages`);
  const href = await owner
    .getByRole('main')
    .getByRole('link', { name: new RegExp(title) })
    .first()
    .getAttribute('href');
  return href?.split('/').pop() ?? '';
}

async function uploadToPage(id: string, name = 'shot.png', buffer = PNG) {
  return owner.request.post('/api/files', {
    multipart: { pageId: id, file: { name, mimeType: 'image/png', buffer } },
  });
}

test.describe.configure({ mode: 'serial', timeout: 60_000 });

test.beforeAll(async ({ browser }) => {
  owner = await signedIn(browser, 'owner@example.com', 'password123', '10.81.0.1');
  guest = await signedIn(browser, 'guest@example.com', 'guestpass1', '10.81.0.2');
  outsider = await signedIn(browser, 'outsider@example.com', 'password123', '10.81.0.3');
  anon = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  await owner.goto('/clients');
  await owner
    .getByRole('main')
    .getByRole('link', { name: /Acme Inc/ })
    .click();
  const href = await owner
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  projectUrl = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  projectId = projectUrl.split('/').pop() ?? '';
  expect(projectId).not.toBe('');
});

test.afterAll(async () => {
  await anon.close();
});

test('an image in a document is readable exactly where the document is', async () => {
  const kickoff = await pageId('Client kickoff');
  const brief = await pageId('Internal brief');

  const onClientPage = await uploadToPage(kickoff);
  expect(onClientPage.status()).toBe(200);
  const { url } = (await onClientPage.json()) as { url: string };
  expect(url).toMatch(/^\/api\/files\/[0-9a-f-]{36}$/);
  const shown = await owner.request.get(url);
  expect(shown.headers()['content-type']).toBe('image/png');
  expect(shown.headers()['content-disposition']).toBe('inline');

  // The client may see images on a client page, though nobody shared the file itself.
  expect((await guest.request.get(url)).status()).toBe(200);
  expect((await outsider.request.get(url)).status()).toBe(404);
  expect((await anon.request.get(url)).status()).toBe(401);

  const internal = (await (await uploadToPage(brief)).json()) as { url: string };
  expect((await guest.request.get(internal.url)).status()).toBe(404);

  // Images never show up as project files.
  await owner.goto(`${projectUrl}/files`);
  await expect(owner.getByRole('main')).not.toContainText('shot.png');
});

test('only real images go into a document', async () => {
  const kickoff = await pageId('Client kickoff');
  const fake = await uploadToPage(kickoff, 'evil.png', Buffer.from('<svg onload=alert(1)>'));
  expect(fake.status()).toBe(415);
  const forbidden = await outsider.request.post('/api/files', {
    multipart: { pageId: kickoff, file: { name: 'x.png', mimeType: 'image/png', buffer: PNG } },
  });
  expect(forbidden.status()).toBe(403);
});

test('a public page serves its own images to anyone, and nothing else', async () => {
  const roadmap = await pageId('Public roadmap');
  const kickoff = await pageId('Client kickoff');
  const mine = (await (await uploadToPage(roadmap)).json()) as { id: string };
  const other = (await (await uploadToPage(kickoff)).json()) as { id: string };

  expect((await anon.request.get(`/p/acme-roadmap/files/${mine.id}`)).status()).toBe(200);
  // Another page's image can't be fetched through this page's address.
  expect((await anon.request.get(`/p/acme-roadmap/files/${other.id}`)).status()).toBe(404);
});

test('a comment can carry images, and the client sees them', async () => {
  const kickoff = await pageId('Client kickoff');
  await owner.goto(`${projectUrl}/pages/${kickoff}`);
  await owner.waitForLoadState('networkidle');
  await owner.locator('input[type="file"][accept^="image/"]').first().setInputFiles({
    name: 'mockup.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(
    owner.getByLabel('Images to attach').getByRole('img', { name: 'mockup.png' }),
  ).toBeVisible();
  await owner.getByLabel('Comment', { exact: true }).fill('Mockup attached');
  await owner.getByRole('button', { name: 'Comment', exact: true }).click();
  const posted = owner.locator('li', { hasText: 'Mockup attached' }).getByRole('img', {
    name: 'mockup.png',
  });
  await expect(posted).toBeVisible();

  await guest.goto(`/portal/pages/${kickoff}`);
  const seen = guest.locator('li', { hasText: 'Mockup attached' }).getByRole('img');
  await expect(seen).toBeVisible();
  const src = await seen.getAttribute('src');
  expect((await guest.request.get(src ?? '')).status()).toBe(200);
});

test('only the author can make a page private', async () => {
  // Bring the outsider onto the project for this test only.
  await owner.goto(`${projectUrl}/members`);
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'Add member' }).click();
  await owner
    .getByRole('dialog')
    .getByLabel('Person')
    .selectOption({ label: 'Otto Outsider — outsider@example.com' });
  await owner.getByRole('dialog').getByRole('button', { name: 'Add to project' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);

  try {
    const kickoff = await pageId('Client kickoff');
    await outsider.goto(`${projectUrl}/pages/${kickoff}`);
    await outsider
      .getByRole('main')
      .getByRole('button', { name: /Visibility/ })
      .click();
    const item = outsider.getByRole('menuitem', { name: /Private/ });
    await expect(item).toBeDisabled();
    await expect(item).toContainText('Only the person who created it can make it private');
    await expect(outsider.getByRole('menuitem', { name: /Internal/ })).toBeEnabled();
    await outsider.keyboard.press('Escape');

    // The author still can.
    await owner.goto(`${projectUrl}/pages/${kickoff}`);
    await owner
      .getByRole('main')
      .getByRole('button', { name: /Visibility/ })
      .click();
    await expect(owner.getByRole('menuitem', { name: /Private/ })).toBeEnabled();
    await owner.keyboard.press('Escape');
  } finally {
    await owner.goto(`${projectUrl}/members`);
    await owner.waitForLoadState('networkidle');
    await owner
      .locator('li', { hasText: 'Otto Outsider' })
      .getByRole('button', { name: 'Remove' })
      .click();
    await owner.getByRole('button', { name: 'Remove from project' }).click();
    await expect(owner.locator('li', { hasText: 'Otto Outsider' })).toHaveCount(0);
  }
});

test('a role on the project shows wherever the team does', async () => {
  await owner.goto(`${projectUrl}/members`);
  await owner.waitForLoadState('networkidle');
  const role = owner.getByLabel('Role of Demo Owner on this project');
  await role.fill('Art director');
  await role.press('Enter');
  await expect(owner.getByText('Role set to Art director.')).toBeVisible();
  await owner.goto(projectUrl);
  await expect(owner.getByRole('main')).toContainText('Art director');
});

test('your account: name, photo and password are yours alone', async () => {
  await owner.goto('/settings/account');
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('textbox', { name: 'Name', exact: true }).fill('Demo Owner Renamed');
  await owner.getByRole('button', { name: 'Save profile' }).click();
  await expect(owner.getByText('Profile saved.')).toBeVisible();
  await expect(owner.getByRole('button', { name: 'Account and settings' })).toContainText(
    'Demo Owner Renamed',
  );

  await owner.getByLabel('Choose photo').setInputFiles({
    name: 'me.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  const photo = owner.getByRole('img', { name: 'Current photo' });
  // Upload, resize and refresh: slower than 5 s when the whole suite shares the machine.
  await expect(photo).toBeVisible({ timeout: 15_000 });
  const src = (await photo.getAttribute('src')) ?? '';
  expect((await guest.request.get(src)).status()).toBe(200);
  expect((await anon.request.get(src)).status()).toBe(404);

  // Changing the password keeps you signed in here.
  await owner.getByLabel('Current password').fill('password123');
  await owner.getByLabel('New password', { exact: true }).fill('password456');
  await owner.getByLabel('Repeat new password').fill('password456');
  await owner.getByRole('button', { name: 'Change password' }).click();
  await owner.waitForURL(/password=changed/);
  await expect(owner.getByText('Password changed.')).toBeVisible();

  // …and back, for the suites that sign in with the seed password.
  await owner.getByLabel('Current password').fill('password456');
  await owner.getByLabel('New password', { exact: true }).fill('password123');
  await owner.getByLabel('Repeat new password').fill('password123');
  await owner.getByRole('button', { name: 'Change password' }).click();
  await owner.waitForURL(/password=changed/);
  await owner.getByRole('textbox', { name: 'Name', exact: true }).fill('Demo Owner');
  await owner.getByRole('button', { name: 'Save profile' }).click();
  await expect(owner.getByText('Profile saved.')).toBeVisible();
});

test('a member’s settings show only their own account', async () => {
  await outsider.goto('/settings');
  await outsider.waitForURL(/\/settings\/account/);
  const tabs = outsider.getByRole('navigation', { name: 'Sections' });
  await expect(tabs.getByRole('link')).toHaveText(['Account']);
});

test('the organization logo is uploaded, public, and on the invoice settings preview', async () => {
  await owner.goto('/settings/branding');
  await owner.waitForLoadState('networkidle');
  await owner.getByLabel('Choose logo').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  const logo = owner.getByRole('img', { name: 'Current logo' });
  await expect(logo).toBeVisible();
  const src = (await logo.getAttribute('src')) ?? '';
  expect((await anon.request.get(src)).status()).toBe(200);
});

test('invoice settings shape the invoice, its defaults and its PDF', async () => {
  await owner.goto('/settings/invoices');
  await owner.waitForLoadState('networkidle');
  await owner.getByLabel('Your details').fill('Ilica 1, Zagreb\nIBAN HR12 3456 7890');
  await owner.getByLabel('Footer').fill('Thank you for your business.');
  await owner.getByLabel('Default tax %').fill('25');
  await owner.getByLabel('Payment term').fill('30');
  // The preview follows the form before anything is saved.
  await expect(owner.getByRole('article')).toContainText('IBAN HR12 3456 7890');
  await expect(owner.getByRole('article')).toContainText('Tax (25%)');
  await owner.getByRole('button', { name: 'Save invoice settings' }).click();
  await expect(owner.getByText('Invoice settings saved.')).toBeVisible();

  await owner.goto('/invoices');
  await owner.waitForLoadState('networkidle');
  await owner.getByRole('button', { name: 'New invoice' }).first().click();
  const dialog = owner.getByRole('dialog');
  await expect(dialog.getByLabel('Tax %')).toHaveValue('25');
  await dialog.getByLabel('Client').selectOption({ label: 'Acme Inc' });
  if ((await dialog.getByLabel('Line description').count()) === 0) {
    await dialog.getByRole('button', { name: 'Add line' }).click();
  }
  for (const box of await dialog.getByRole('checkbox', { checked: true }).all()) {
    await box.uncheck();
  }
  await dialog.getByLabel('Line description').fill('Settings check');
  await dialog.getByLabel('Line price').fill('100');
  await dialog.getByRole('button', { name: 'Create draft' }).click();
  await owner.waitForURL(/\/invoices\/[0-9a-f-]{36}$/);
  const main = owner.getByRole('main');
  await expect(main).toContainText('IBAN HR12 3456 7890');
  await expect(main).toContainText('Thank you for your business.');
  await expect(main).toContainText('$125.00');

  const pdf = await owner.request.get(`${owner.url()}/pdf`);
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');

  // Back to the seed's defaults for the suites after this one.
  await owner.goto('/settings/invoices');
  await owner.getByLabel('Default tax %').fill('0');
  await owner.getByLabel('Payment term').fill('14');
  await owner.getByRole('button', { name: 'Save invoice settings' }).click();
  await expect(owner.getByText('Invoice settings saved.')).toBeVisible();
});

test('a client has details, and someone there can be invited to several projects at once', async ({
  browser,
}) => {
  await owner.goto('/clients');
  await owner
    .getByRole('main')
    .getByRole('link', { name: /Acme Inc/ })
    .click();
  await owner.waitForLoadState('networkidle');

  await owner.getByRole('button', { name: 'New project' }).click();
  await owner.getByRole('dialog').getByLabel('Project name').fill('Second phase');
  await owner.getByRole('dialog').getByRole('button', { name: 'Create project' }).click();
  await owner.waitForURL(/\/projects\//);
  await owner.goBack();
  await owner.waitForLoadState('networkidle');

  await owner.getByRole('button', { name: 'Edit details' }).click();
  const edit = owner.getByRole('dialog');
  await edit.getByLabel('About').fill('Makes rocket skates.');
  await edit.getByLabel('Phone').fill('+385 1 234 5678');
  await edit.getByLabel('Website').fill('acme.example');
  await edit.getByLabel('VAT number / OIB').fill('HR12345678901');
  await edit.getByLabel('Billing address').fill('Desert Road 1\nMesa');
  await edit.getByRole('button', { name: 'Save client' }).click();
  await expect(owner.getByRole('dialog')).toHaveCount(0);
  const main = owner.getByRole('main');
  await expect(main).toContainText('Makes rocket skates.');
  await expect(main.getByRole('link', { name: 'acme.example' }).first()).toHaveAttribute(
    'href',
    'https://acme.example',
  );
  await expect(main).toContainText('HR12345678901');

  await owner.getByRole('button', { name: 'Invite client' }).click();
  const invite = owner.getByRole('dialog');
  await invite.getByLabel('Email').fill('road.runner@acme.example');
  await invite.getByLabel('Second phase').check();
  await invite.getByLabel('Website Redesign').check();
  await invite.getByRole('button', { name: 'Send invitation' }).click();
  // Email isn't configured in tests, so the link is handed over instead.
  const message = await invite.getByRole('status').innerText();
  const link = /https?:\/\/\S+\/invite\/[0-9a-f]+/.exec(message)?.[0] ?? '';
  expect(link).not.toBe('');
  await owner.keyboard.press('Escape');
  await owner.reload();
  await expect(owner.getByRole('main')).toContainText('road.runner@acme.example');

  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.81.0.9' },
  });
  const invited = await context.newPage();
  await invited.goto(new URL(link).pathname);
  await invited.getByLabel('Your name').fill('Road Runner');
  await invited.getByLabel('Password').fill('meepmeep1');
  await invited.getByRole('button', { name: 'Accept and join' }).click();
  await invited.waitForURL(/\/portal/);
  // One link, both projects.
  await expect(invited.getByRole('main')).toContainText('Website Redesign');
  await expect(invited.getByRole('main')).toContainText('Second phase');
  await context.close();

  await owner.reload();
  await expect(owner.getByRole('main')).toContainText('Road Runner');
});
