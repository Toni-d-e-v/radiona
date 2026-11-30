import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** The Docs tab as a file manager: tree, filter, and drag to nest. */
test('documents can be filtered and dragged inside one another', async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.84.0.1' },
  });
  const page = await context.newPage();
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
  await page.waitForLoadState('networkidle');
  const tree = page.getByRole('tree', { name: 'Documents' });

  await page.getByLabel('Filter documents').fill('roadmap');
  await expect(tree.getByRole('treeitem')).toHaveCount(1);
  await expect(page.getByRole('main')).toContainText(/1 of \d+ documents match/);
  await page.getByLabel('Filter documents').fill('');

  const from = await tree.getByRole('link', { name: 'Public roadmap', exact: true }).boundingBox();
  const to = await tree
    .getByRole('treeitem')
    .filter({ has: page.getByRole('link', { name: 'Client kickoff', exact: true }) })
    .boundingBox();
  if (!from || !to) throw new Error('rows not laid out');
  await page.mouse.move(from.x + 10, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, from.y + from.height / 2 + 8, { steps: 4 });
  await page.mouse.move(to.x + 200, to.y + to.height / 2, { steps: 15 });
  await page.mouse.up();

  const child = tree
    .getByRole('treeitem')
    .filter({ has: page.getByRole('link', { name: 'Public roadmap', exact: true }) });
  await expect(child).toHaveAttribute('aria-level', '2');
  await expect(page).toHaveURL(/\/pages$/);
});
