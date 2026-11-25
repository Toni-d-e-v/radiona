import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** Seeded demo owner (see packages/db seed). */
const OWNER = { email: 'owner@example.com', password: 'password123' };

test.describe('auth', () => {
  test('unauthenticated users are redirected to login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('rejects a wrong password', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', OWNER.email);
    await page.fill('input[name="password"]', 'definitely-wrong');
    await page.click('button:has-text("Sign in")');
    await expect(page.locator('text=Invalid email or password')).toBeVisible();
  });

  test('owner can sign in and reach home', async ({ page }) => {
    await login(page, OWNER.email, OWNER.password);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Home');
  });

  test('signup is closed once the instance has an owner', async ({ page }) => {
    await page.goto('/signup');
    await expect(page).toHaveURL(/\/login/);
  });
});
