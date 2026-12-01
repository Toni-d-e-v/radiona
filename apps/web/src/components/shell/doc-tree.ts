import type { PageTreeItem } from '@radiona/db';

export interface DocNode extends PageTreeItem {
  depth: number;
  /** How many documents sit directly under this one. */
  childCount: number;
}

/** Pages in tree order (parents before their children), each with its depth. */
export function flattenDocs(items: PageTreeItem[]): DocNode[] {
  const byParent = new Map<string | null, PageTreeItem[]>();
  // A parent this user can't see must not take its readable children with it.
  const known = new Set(items.map((item) => item.id));
  for (const item of items) {
    const parentId = item.parentId && known.has(item.parentId) ? item.parentId : null;
    const list = byParent.get(parentId) ?? [];
    list.push(item);
    byParent.set(parentId, list);
  }
  const out: DocNode[] = [];
  const walk = (parentId: string | null, depth: number): void => {
    for (const item of byParent.get(parentId) ?? []) {
      out.push({ ...item, depth, childCount: byParent.get(item.id)?.length ?? 0 });
      walk(item.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

/** True when `id` is `ancestorId` or sits somewhere under it. */
export function isWithin(tree: DocNode[], id: string, ancestorId: string): boolean {
  const parentOf = new Map(tree.map((node) => [node.id, node.parentId]));
  for (let cursor: string | null = id; cursor; cursor = parentOf.get(cursor) ?? null) {
    if (cursor === ancestorId) return true;
  }
  return false;
}

/**
 * Where a dragged page lands for a drop target id: `before:<id>`, `after:<id>`,
 * `into:<id>` or `root:end`. Null when the drop would change nothing or put a
 * page inside itself.
 */
export function resolveDrop(
  tree: DocNode[],
  pageId: string,
  overId: string,
): { parentId: string | null; beforeId: string | null } | null {
  const [zone, targetId] = overId.split(':');
  if (zone === 'root') return { parentId: null, beforeId: null };
  const target = targetId ? tree.find((node) => node.id === targetId) : undefined;
  if (!target || isWithin(tree, target.id, pageId)) return null;

  if (zone === 'into') return { parentId: target.id, beforeId: null };
  if (zone === 'before') return { parentId: target.parentId, beforeId: target.id };
  if (zone === 'after') {
    // The next sibling after the target's own subtree; none means last.
    const at = tree.indexOf(target);
    const next = tree
      .slice(at + 1)
      .find((node) => node.depth <= target.depth && node.id !== pageId);
    return {
      parentId: target.parentId,
      beforeId: next && next.parentId === target.parentId ? next.id : null,
    };
  }
  return null;
}

/** Pages whose title matches, plus the parents needed to show where they live. */
export function filterTree(
  tree: DocNode[],
  query: string,
): { shown: Set<string>; hits: Set<string> } {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = new Set(
    tree
      .filter((node) => words.every((word) => node.title.toLowerCase().includes(word)))
      .map((node) => node.id),
  );
  const parentOf = new Map(tree.map((node) => [node.id, node.parentId]));
  const shown = new Set<string>();
  for (const id of hits) {
    for (
      let cursor: string | null = id;
      cursor && !shown.has(cursor);
      cursor = parentOf.get(cursor) ?? null
    ) {
      shown.add(cursor);
    }
  }
  return { shown, hits };
}

/** The rows to show: everything except what sits under a collapsed document. */
export function visibleDocs(tree: DocNode[], isCollapsed: (id: string) => boolean): DocNode[] {
  const out: DocNode[] = [];
  let hideBelow: number | null = null;
  for (const node of tree) {
    if (hideBelow !== null && node.depth > hideBelow) continue;
    hideBelow = null;
    out.push(node);
    if (node.childCount > 0 && isCollapsed(node.id)) hideBelow = node.depth;
  }
  return out;
}
