import { describe, expect, it } from 'vitest';
import { prepareImport, titleFromFileName } from './import-text';

describe('prepareImport', () => {
  it('names the document after the file', () => {
    expect(titleFromFileName('C:\\notes\\Project plan.v2.md')).toBe('Project plan.v2');
    expect(prepareImport('Plan.md', 'Hello').title).toBe('Plan');
  });

  it('takes the title from front matter and drops it', () => {
    const prepared = prepareImport(
      'a.md',
      '---\ntitle: "Kickoff notes"\ndate: 2026-01-01\n---\n# Hi\r\n',
    );
    expect(prepared.title).toBe('Kickoff notes');
    expect(prepared.body).toBe('# Hi\n');
  });

  it('drops MDX imports and exports, but not inside code', () => {
    const mdx = [
      "import Chart from './Chart'",
      'export const meta = {}',
      '',
      'Text',
      '```js',
      "import x from 'y'",
      '```',
    ].join('\n');
    const body = prepareImport('page.mdx', mdx).body;
    expect(body).not.toContain('Chart');
    expect(body).not.toContain('export const');
    expect(body).toContain("import x from 'y'");
  });

  it('keeps plain .txt literal unless it is Markdown', () => {
    expect(prepareImport('todo.txt', 'buy 2 * 3 apples').kind).toBe('text');
    expect(prepareImport('notes.txt', '# Notes\n\n- one\n- two').kind).toBe('markdown');
  });

  it('cleans Notion’s code markers', () => {
    expect(prepareImport('n.md', '```js \\\na() \\\n```').body).toBe('```js\na()\n```');
  });
});
