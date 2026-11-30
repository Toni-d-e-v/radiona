import { describe, expect, it } from 'vitest';
import type { PageTreeItem } from '@radiona/db';
import { filterTree, flattenDocs, resolveDrop } from './doc-tree';

const page = (id: string, parentId: string | null, title = id): PageTreeItem => ({
  id,
  parentId,
  title,
  icon: null,
  visibility: 'internal',
  updatedAt: new Date(0),
  published: false,
  authorId: null,
  sortOrder: 0,
});

// a
//   a1
//   a2
// b
const tree = flattenDocs([page('a', null), page('a1', 'a'), page('a2', 'a'), page('b', null)]);

describe('doc tree', () => {
  it('orders parents before children, with depth and child counts', () => {
    expect(tree.map((n) => `${n.depth}${n.id}`)).toEqual(['0a', '1a1', '1a2', '0b']);
    expect(tree.find((n) => n.id === 'a')?.childCount).toBe(2);
  });

  it('drops before, into and after a row', () => {
    expect(resolveDrop(tree, 'b', 'before:a1')).toEqual({ parentId: 'a', beforeId: 'a1' });
    expect(resolveDrop(tree, 'b', 'into:a2')).toEqual({ parentId: 'a2', beforeId: null });
    // After a parent means after its whole subtree.
    expect(resolveDrop(tree, 'a2', 'after:a')).toEqual({ parentId: null, beforeId: 'b' });
    expect(resolveDrop(tree, 'a1', 'after:a2')).toEqual({ parentId: 'a', beforeId: null });
    expect(resolveDrop(tree, 'a1', 'root:end')).toEqual({ parentId: null, beforeId: null });
  });

  it('never puts a page inside itself', () => {
    expect(resolveDrop(tree, 'a', 'into:a1')).toBeNull();
    expect(resolveDrop(tree, 'a', 'before:a')).toBeNull();
  });

  it('search keeps the path to each match', () => {
    const titled = flattenDocs([page('a', null, 'Brand'), page('a1', 'a', 'Logo files')]);
    const { shown, hits } = filterTree(titled, 'logo');
    expect([...hits]).toEqual(['a1']);
    expect([...shown].sort()).toEqual(['a', 'a1']);
  });
});
