import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

/** Pasting into the document editor. Runs against the demo seed. */
let page: Page;

test.describe.configure({ mode: 'serial', timeout: 60_000 });

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': '10.82.0.1' },
  });
  page = await context.newPage();
  await login(page, 'owner@example.com', 'password123');
});

async function newDocument(): Promise<void> {
  await page.goto('/dashboard');
  const href = await page
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  const project = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  await page.goto(`${project}/pages`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('main').getByRole('button', { name: 'New document' }).first().click();
  await page.waitForURL(/\/pages\/[0-9a-f-]{36}/);
  await expect(page.locator('[data-editor-status="saved"]')).toBeVisible({ timeout: 15_000 });
}

/** A paste as a browser delivers it: plain text plus the page's HTML. */
async function paste(text: string, html: string): Promise<void> {
  await page.locator('.bn-editor [contenteditable="true"], .bn-editor').first().click();
  await page.evaluate(
    ({ text, html }) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      data.setData('text/html', html);
      const target = document.querySelector('.ProseMirror') as HTMLElement;
      target.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    },
    { text, html },
  );
}

test('Markdown copied on Windows becomes headings and code blocks, not backticks', async () => {
  await newDocument();
  const markdown = [
    '## User Model',
    '',
    '```jsx',
    '{',
    '  userId: String, // Unique identifier',
    '  balance: Number, // Current balance',
    '}',
    '```',
    '',
    'Plain closing line.',
  ].join('\r\n');
  // Copied from a page that shows Markdown as text: its HTML has the backticks too.
  const html = markdown
    .split('\r\n')
    .map((line) => `<p>${line}</p>`)
    .join('');
  await paste(markdown, html);

  const editor = page.locator('.bn-editor');
  const code = editor.locator('[data-content-type="codeBlock"]');
  await expect(code).toHaveCount(1);
  await expect(code).toContainText('userId: String, // Unique identifier');
  await expect(code).toHaveAttribute('data-language', 'jsx');
  // Highlighted, in colors for both themes.
  const token = code.locator('.shiki').first();
  await expect(token).toBeVisible({ timeout: 10_000 });
  await expect(token).toHaveAttribute('style', /--shiki-dark/);
  await expect(editor.locator('[data-content-type="heading"]')).toContainText('User Model');
  await expect(editor).not.toContainText('```');
  await expect(editor).toContainText('Plain closing line.');
});

test('ordinary text pastes as text', async () => {
  await newDocument();
  await paste('Just a sentence, 2 * 3 = 6.\r\nAnd another.', '<p>Just a sentence, 2 * 3 = 6.</p>');
  const editor = page.locator('.bn-editor');
  await expect(editor).toContainText('Just a sentence, 2 * 3 = 6.');
  await expect(editor.locator('[data-content-type="codeBlock"]')).toHaveCount(0);
});

test('typing ```jsx and a space starts a code block', async () => {
  await newDocument();
  await page.locator('.bn-editor').click();
  await page.keyboard.type('```jsx ');
  await page.keyboard.type('const answer = 42;');
  const code = page.locator('.bn-editor [data-content-type="codeBlock"]');
  await expect(code).toContainText('const answer = 42;');
});

test('a Markdown file imports as a new document', async () => {
  await page.goto('/dashboard');
  const href = await page
    .getByRole('main')
    .getByRole('link', { name: /Website Redesign/ })
    .first()
    .getAttribute('href');
  const project = /\/projects\/[0-9a-f-]{36}/.exec(href ?? '')?.[0] ?? '';
  await page.goto(`${project}/pages`);
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Markdown or text file to import').setInputFiles({
    name: 'Launch notes.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(
      '# Launch plan\r\n\r\n- First\r\n- Second\r\n\r\n```ts\r\nconst ready = true;\r\n```\r\n',
    ),
  });
  await page.waitForURL(/\/pages\/[0-9a-f-]{36}/);
  // The leading heading becomes the title instead of repeating in the text.
  await expect(page.getByLabel('Page title')).toHaveValue('Launch plan');
  const editor = page.locator('.bn-editor');
  await expect(editor.locator('[data-content-type="bulletListItem"]')).toHaveCount(2);
  const code = editor.locator('[data-content-type="codeBlock"]');
  await expect(code).toHaveAttribute('data-language', 'ts');
  await expect(code).toContainText('const ready = true;');
});

test('a document imports a file in place and exports Markdown', async () => {
  await newDocument();
  await page.getByLabel('File to import into this document').setInputFiles({
    name: 'Notes.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('# Kickoff\n\n- Scope\n- Budget\n\n```sql\nselect 1;\n```\n'),
  });
  const editor = page.locator('.bn-editor');
  await expect(editor.locator('[data-content-type="bulletListItem"]')).toHaveCount(2);
  await expect(editor.locator('[data-content-type="codeBlock"]')).toContainText('select 1;');
  // An untitled document takes the file's own heading as its title.
  await expect(page.getByLabel('Page title')).toHaveValue('Kickoff');

  await page.getByRole('button', { name: 'Export' }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: 'Markdown (.md)' }).click(),
  ]);
  expect(file.suggestedFilename()).toBe('kickoff.md');
  const stream = await file.createReadStream();
  let text = '';
  for await (const chunk of stream) text += String(chunk);
  expect(text).toMatch(/[*-] Scope/);
  expect(text).toContain('```sql');
});
