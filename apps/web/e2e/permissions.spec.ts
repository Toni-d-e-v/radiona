import { expect, test } from '@playwright/test';
import { login, logout, openProject, workspaceNav } from './helpers';

/**
 * Release-blocking permission surface (build-plan §12). These assert the
 * visibility ladder and portal isolation through the real HTTP stack, against
 * the demo seed (`pnpm db:seed`).
 */
const OWNER = { email: 'owner@example.com', password: 'password123' };
const GUEST = { email: 'guest@example.com', password: 'guestpass1' };
const CLIENT_NAME = 'Acme Inc';
const PROJECT_NAME = 'Website Redesign';

test.describe('visibility ladder & portal isolation', () => {
  test('public page is readable with no session', async ({ page }) => {
    const res = await page.goto('/p/acme-roadmap');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Public roadmap' })).toBeVisible();
  });

  test('unknown public slug is unavailable', async ({ page }) => {
    await page.goto('/p/nope-not-real');
    await expect(page.getByRole('heading', { name: 'Page unavailable' })).toBeVisible();
  });

  test('owner sees the staff shell', async ({ page }) => {
    await login(page, OWNER.email, OWNER.password);
    await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible();
    await expect(workspaceNav(page).getByRole('link', { name: 'My work' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Clients and projects' })).toBeVisible();
  });

  test('client guest is confined to the portal', async ({ page }) => {
    await login(page, GUEST.email, GUEST.password);
    await expect(page).toHaveURL(/\/portal/);

    // Staff surfaces bounce back to the portal.
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/portal/);
    await page.goto('/clients');
    await expect(page).toHaveURL(/\/portal/);
    await page.goto('/invoices');
    await expect(page).toHaveURL(/\/portal/);
  });

  test('client guest sees client pages but not internal ones', async ({ page }) => {
    // As owner, find the internal document's id from the project's Docs tab.
    await login(page, OWNER.email, OWNER.password);
    await openProject(page, CLIENT_NAME, PROJECT_NAME);
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('link', { name: /^Docs/ })
      .click();

    const internalHref = await page
      .getByRole('link', { name: /Internal brief/ })
      .first()
      .getAttribute('href');
    expect(internalHref).toBeTruthy();
    const internalPageId = internalHref!.split('/').pop()!;

    // Now as the guest: the internal page must 404 in the portal.
    await logout(page);
    await login(page, GUEST.email, GUEST.password);

    const res = await page.goto(`/portal/pages/${internalPageId}`);
    expect(res?.status()).toBe(404);

    // …while the client-visible page is reachable from the portal.
    await page.goto('/portal');
    await page.getByRole('link', { name: PROJECT_NAME }).first().click();
    await expect(page.getByRole('link', { name: /Client kickoff/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Internal brief/ })).toHaveCount(0);
  });

  test('client guest sees only client-visible tasks', async ({ page }) => {
    await login(page, GUEST.email, GUEST.password);
    await page.getByRole('link', { name: PROJECT_NAME }).first().click();
    await expect(page.getByText('Audit current site')).toBeVisible();
    await expect(page.getByText('Draft internal budget')).toHaveCount(0);
  });
});

test.describe('task detail', () => {
  test('a task opens in a panel, with comments, and closes back to the list', async ({ page }) => {
    await login(page, OWNER.email, OWNER.password);
    await openProject(page, CLIENT_NAME, PROJECT_NAME);
    await page.getByRole('link', { name: /^Tasks/ }).click();

    await page.getByRole('button', { name: 'Audit current site' }).first().click();
    await expect(page).toHaveURL(/[?&]task=/);

    const panel = page.getByRole('dialog');
    await expect(panel).toBeVisible();
    // Task comments were previously unreachable: the schema and canAccess both
    // supported them, but no UI ever mounted them.
    await expect(panel.getByRole('heading', { name: /^Comments/ })).toBeVisible();

    await page.getByRole('button', { name: 'Close panel' }).click();
    await expect(page).not.toHaveURL(/[?&]task=/);
  });
});
