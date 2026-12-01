import { describe, expect, it } from 'vitest';
import {
  docFiles,
  folderChain,
  folderTitle,
  isSafeDocsPath,
  normalizeDocsPath,
  parentFolder,
  planSync,
  pushTouchesDocs,
} from './docs-plan';

const file = (path: string, sha = 'a', size = 10) => ({ path, sha, size });

describe('docs sync planning', () => {
  it('normalizes and checks the docs path', () => {
    expect(normalizeDocsPath(' ./docs/ ')).toBe('docs');
    expect(normalizeDocsPath('/handbook/guides')).toBe('handbook/guides');
    expect(normalizeDocsPath('.')).toBe('');
    expect(isSafeDocsPath('docs/guides')).toBe(true);
    expect(isSafeDocsPath('docs/../src')).toBe(false);
    expect(isSafeDocsPath('docs;rm')).toBe(false);
  });

  it('picks markdown under the docs path, skipping dot-folders and huge files', () => {
    const tree = [
      file('README.md'),
      file('docs/index.md'),
      file('docs/guide/setup.mdx'),
      file('docs/logo.png'),
      file('docs/.vitepress/config.md'),
      file('docs/huge.md', 'a', 5 * 1024 * 1024),
      file('docsextra/other.md'),
    ];
    expect(docFiles(tree, 'docs').map((f) => f.path)).toEqual([
      'docs/guide/setup.mdx',
      'docs/index.md',
    ]);
    expect(docFiles(tree, '').map((f) => f.path)).toContain('README.md');
  });

  it('builds folder chains and parents', () => {
    expect(folderChain('docs', 'docs/a/b/c.md')).toEqual(['docs/a/', 'docs/a/b/']);
    expect(folderChain('docs', 'docs/c.md')).toEqual([]);
    expect(folderChain('', 'a/c.md')).toEqual(['a/']);
    expect(parentFolder('docs', 'docs/a/b/c.md')).toBe('docs/a/b/');
    expect(parentFolder('docs', 'docs/a/b/')).toBe('docs/a/');
    expect(parentFolder('docs', 'docs/a/')).toBeNull();
    expect(folderTitle('docs/api-reference/')).toBe('Api reference');
  });

  it('plans changed, unchanged and removed pages', () => {
    const plan = planSync(
      [file('docs/a.md', 'new'), file('docs/b.md', 'same'), file('docs/x/c.md', 'c1')],
      'docs',
      [
        { path: 'docs/a.md', blobSha: 'old', pageId: 'p-a' },
        { path: 'docs/b.md', blobSha: 'same', pageId: 'p-b' },
        { path: 'docs/gone.md', blobSha: 'g', pageId: 'p-gone' },
        { path: 'docs/old-folder/', blobSha: null, pageId: 'p-folder' },
      ],
    );
    expect(plan.folders).toEqual(['docs/x/']);
    expect(plan.changed.map((f) => f.path)).toEqual(['docs/a.md', 'docs/x/c.md']);
    expect(plan.unchanged.map((f) => f.path)).toEqual(['docs/b.md']);
    expect(plan.removed.map((s) => s.pageId)).toEqual(['p-gone', 'p-folder']);
  });

  it('wakes only for pushes that touch docs', () => {
    expect(pushTouchesDocs([{ modified: ['src/a.ts'] }], 'docs')).toBe(false);
    expect(pushTouchesDocs([{ modified: ['src/a.ts'] }, { removed: ['docs/a.md'] }], 'docs')).toBe(
      true,
    );
    expect(pushTouchesDocs([{ added: ['docs/logo.png'] }], 'docs')).toBe(false);
  });
});
