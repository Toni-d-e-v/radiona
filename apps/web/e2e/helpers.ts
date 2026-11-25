import { expect, type Page } from '@playwright/test';

/** Sign in through the real login form. */
export async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });
}

/** Sign out. In the staff shell this lives inside the account menu. */
export async function logout(page: Page): Promise<void> {
  const accountMenu = page.getByRole('button', { name: 'Account and settings' });
  if (await accountMenu.isVisible().catch(() => false)) {
    await accountMenu.click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
  } else {
    // Portal and public shells expose a plain sign-out button.
    await page.getByRole('button', { name: 'Sign out' }).click();
  }
  await page.waitForURL('**/login');
}

/** The rail's global navigation group (Inbox, My work, Invoices…). */
export function workspaceNav(page: Page) {
  return page.getByRole('navigation', { name: 'Workspace' });
}

/** The rail's client → project → document tree. */
export function railTree(page: Page) {
  return page.getByRole('navigation', { name: 'Clients and projects' });
}

/**
 * Open a project from the rail tree, expanding its client first.
 *
 * The tree collapses by default and persists expansion per browser profile, so a
 * test must never assume a project is already on screen.
 */
export async function openProject(
  page: Page,
  clientName: string,
  projectName: string,
): Promise<void> {
  const tree = railTree(page);
  const expandClient = tree.getByRole('button', { name: `Expand ${clientName}` });
  const project = tree.getByRole('link', { name: projectName, exact: true }).first();

  // The rail is server-rendered and hydrates after first paint, so a click that
  // lands in that window is simply dropped. Drive the disclosure until the
  // project is genuinely on screen rather than assuming one click took.
  // (Once expanded the button's label flips to "Collapse", so this can't toggle
  // it back shut.)
  await expect(async () => {
    if (await expandClient.isVisible().catch(() => false)) await expandClient.click();
    await expect(project).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });

  await project.click();
  await page.waitForURL(/\/projects\//);
}
