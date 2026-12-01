import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** Files dropped into a document: PDFs and other files, not only images. */
test('a PDF goes into a document and downloads as a PDF; nothing else is trusted', async ({
  browser,
}) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.61' },
  });
  const page = await context.newPage();
  await login(page, 'owner@example.com', 'password123');
  await page.goto('/dashboard');
  const href = await page
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  const project = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  await page.goto(`${project}/pages`);
  await page.getByRole('main').getByRole('button', { name: 'New document' }).first().click();
  await page.waitForURL(/\/pages\/[0-9a-f-]{36}/);
  const pageId = page.url().split('/').pop() ?? '';

  const upload = (name: string, mimeType: string, body: string) =>
    page.request.post('/api/files', {
      multipart: { pageId, file: { name, mimeType, buffer: Buffer.from(body) } },
    });

  const pdf = await upload(
    'Offer.pdf',
    'application/pdf',
    '%PDF-1.4\n%fake but well-formed enough\n',
  );
  expect(pdf.status()).toBe(200);
  const { url } = (await pdf.json()) as { url: string };
  const download = await page.request.get(url);
  expect(download.headers()['content-type']).toBe('application/pdf');
  expect(download.headers()['content-disposition']).toContain('attachment');

  // A page that claims to be a PDF is served as an opaque download, never as HTML.
  const disguised = await upload('evil.pdf', 'application/pdf', '<script>alert(1)</script>');
  expect(disguised.status()).toBe(200);
  const served = await page.request.get(((await disguised.json()) as { url: string }).url);
  expect(served.headers()['content-type']).toBe('application/octet-stream');
  expect(served.headers()['x-content-type-options']).toBe('nosniff');

  // Someone who can't edit the page can't put files in it.
  const other = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.62' } });
  const outsider = await other.newPage();
  await login(outsider, 'outsider@example.com', 'password123');
  const refused = await outsider.request.post('/api/files', {
    multipart: {
      pageId,
      file: { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') },
    },
  });
  expect(refused.status()).toBe(403);
  await other.close();
  await context.close();
});
