import { createCodeBlockSpec } from '@blocknote/core';
import { codeBlockOptions } from '@blocknote/code-block';

type Highlighter = Awaited<ReturnType<NonNullable<typeof codeBlockOptions.createHighlighter>>>;

/**
 * BlockNote colors code with the first loaded shiki theme, which is always the
 * dark one. Asking for both themes instead yields `--shiki-light` and
 * `--shiki-dark` per token, and globals.css picks the one matching the app.
 */
async function createDualThemeHighlighter(): Promise<Highlighter> {
  const create = codeBlockOptions.createHighlighter;
  if (!create) throw new Error('@blocknote/code-block ships no highlighter');
  const highlighter = await create();
  return {
    ...highlighter,
    codeToTokens: (code, options) =>
      highlighter.codeToTokens(code, {
        lang: options.lang,
        themes: { light: 'github-light', dark: 'github-dark' },
        defaultColor: false,
      }),
  };
}

/** Code blocks with a language picker and colors that follow the app's theme. */
export const codeBlock = createCodeBlockSpec({
  ...codeBlockOptions,
  createHighlighter: createDualThemeHighlighter,
});
