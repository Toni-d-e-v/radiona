'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { Building2, ChevronRight, FileText, GripVertical, Plus } from 'lucide-react';
import type { PageTreeItem } from '@radiona/db';
import { reorderPageAction, createPageAction } from '@/server/page-actions';
import { VisibilityChip } from '@/components/ui/VisibilityChip';
import { useAction, formDataOf } from '@/lib/use-action';
import { navRowClass, NAV_ROW } from './NavRow';
import { useRailDocs } from './RailDocs';
import { cn } from '@/lib/cn';

export interface RailProject {
  id: string;
  name: string;
  clientId: string;
}

export interface RailClient {
  id: string;
  name: string;
  projects: RailProject[];
}

const STORAGE_KEY = 'radiona:rail:expanded';

/** Expansion survives navigation and reload — the tree is a place, not a state. */
function useExpanded(): {
  isOpen: (id: string) => boolean;
  toggle: (id: string) => void;
  open: (ids: string[]) => void;
} {
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setIds(new Set(JSON.parse(raw) as string[]));
    } catch {
      // A corrupt or unavailable store just means everything starts collapsed.
    }
  }, []);

  const persist = useCallback((next: Set<string>) => {
    setIds(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // Private-mode storage failures must not break navigation.
    }
  }, []);

  return {
    isOpen: (id) => ids.has(id),
    toggle: (id) => {
      const next = new Set(ids);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      persist(next);
    },
    open: (toOpen) => {
      if (toOpen.every((id) => ids.has(id))) return;
      persist(new Set([...ids, ...toOpen]));
    },
  };
}

// When the last drag ended: the mouseup that drops a row would otherwise also
// click its link and open the document.
let lastDragEnd = 0;

interface DocNode extends PageTreeItem {
  depth: number;
}

function flattenDocs(items: PageTreeItem[]): DocNode[] {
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
      out.push({ ...item, depth });
      walk(item.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

/**
 * Clients → projects → documents, in one tree.
 *
 * This is the spine of the product: an agency's work is organised by who it's
 * for, so the rail is organised the same way. It replaces a flat list of feature
 * links plus a second sidebar, which together meant any project was three
 * navigations deep and the word "Tasks" appeared twice meaning two things.
 */
export function RailTree({
  clients,
  onNavigate,
}: {
  clients: RailClient[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const expanded = useExpanded();
  const docs = useRailDocs();

  const activeProjectId = docs?.projectId ?? pathname.match(/^\/projects\/([^/]+)/)?.[1] ?? null;

  // Reveal the path to whatever the user is looking at.
  useEffect(() => {
    if (!activeProjectId) return;
    const client = clients.find((candidate) =>
      candidate.projects.some((project) => project.id === activeProjectId),
    );
    expanded.open([activeProjectId, ...(client ? [client.id] : [])]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProjectId, clients]);

  if (clients.length === 0) {
    return (
      <p className="px-2 py-1.5 text-meta text-ink-subtle">
        No clients yet. Create one to start a project.
      </p>
    );
  }

  return (
    // Deliberately NOT role="tree": that pattern requires roving tabindex and
    // full arrow-key traversal, and claiming it without implementing it both
    // lies to screen readers and prunes the links inside from the accessibility
    // tree. Nested lists of links with real disclosure buttons are honest and
    // fully navigable as-is.
    <nav aria-label="Clients and projects">
      <ul className="flex flex-col">
        {clients.map((client) => {
          const open = expanded.isOpen(client.id);
          const onClientPage = pathname === `/clients/${client.id}`;

          return (
            <li key={client.id}>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => expanded.toggle(client.id)}
                  aria-expanded={open}
                  aria-label={`${open ? 'Collapse' : 'Expand'} ${client.name}`}
                  className="flex size-5 shrink-0 items-center justify-center rounded text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
                >
                  <ChevronRight
                    className={cn('size-3 transition-transform', open && 'rotate-90')}
                    aria-hidden
                  />
                </button>
                <Link
                  href={`/clients/${client.id}`}
                  onClick={onNavigate}
                  aria-current={onClientPage ? 'page' : undefined}
                  className={cn(navRowClass(onClientPage), 'min-w-0 flex-1')}
                >
                  <Building2
                    className={cn(
                      'size-3.5 shrink-0',
                      onClientPage ? 'text-accent-ink' : 'text-ink-subtle',
                    )}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate">{client.name}</span>
                  {client.projects.length > 0 ? (
                    <span className="shrink-0 text-label tabular text-ink-subtle">
                      {client.projects.length}
                    </span>
                  ) : null}
                </Link>
              </div>

              {open ? (
                <ul className="flex flex-col">
                  {client.projects.length === 0 ? (
                    <li className="py-0.5 pl-7 text-meta text-ink-subtle">No projects</li>
                  ) : null}
                  {client.projects.map((project) => (
                    <ProjectNode
                      key={project.id}
                      project={project}
                      open={expanded.isOpen(project.id)}
                      onToggle={() => expanded.toggle(project.id)}
                      onNavigate={onNavigate}
                    />
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ProjectNode({
  project,
  open,
  onToggle,
  onNavigate,
}: {
  project: RailProject;
  open: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const docs = useRailDocs();
  const active = pathname === `/projects/${project.id}`;
  const inProject = pathname.startsWith(`/projects/${project.id}`);
  const showDocs = open && docs?.projectId === project.id;

  return (
    <li className="pl-3">
      <div className="flex items-center">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={`${open ? 'Collapse' : 'Expand'} ${project.name}`}
          className="flex size-5 shrink-0 items-center justify-center rounded text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
        >
          <ChevronRight
            className={cn('size-3 transition-transform', open && 'rotate-90')}
            aria-hidden
          />
        </button>
        <Link
          href={`/projects/${project.id}`}
          onClick={onNavigate}
          aria-current={active ? 'page' : undefined}
          className={cn(navRowClass(active), 'min-w-0 flex-1', !active && inProject && 'text-ink')}
        >
          <span className="min-w-0 flex-1 truncate">{project.name}</span>
        </Link>
      </div>

      {showDocs ? (
        <DocTree
          projectId={project.id}
          pages={docs.pages}
          canWrite={docs.canWrite}
          onNavigate={onNavigate}
        />
      ) : open ? (
        // Only the open project's tree is loaded, so for the rest offer the way
        // in rather than an apology for what isn't there.
        <Link
          href={`/projects/${project.id}/pages`}
          onClick={onNavigate}
          className={cn(navRowClass(false), 'pl-8 text-meta')}
        >
          <FileText className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
          Documents
        </Link>
      ) : null}
    </li>
  );
}

/**
 * The document tree, with drag to reorder and re-parent. Each row exposes two
 * drop targets — a strip above it (drop before, as a sibling) and the row itself
 * (drop into, as a child) — which is enough to express both moves.
 */
function DocTree({
  projectId,
  pages,
  canWrite,
  onNavigate,
}: {
  projectId: string;
  pages: PageTreeItem[];
  canWrite: boolean;
  onNavigate?: () => void;
}) {
  const { run } = useAction();
  const [dragging, setDragging] = useState<string | null>(null);
  const tree = useMemo(() => flattenDocs(pages), [pages]);
  const byId = useMemo(() => new Map(tree.map((node) => [node.id, node])), [tree]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  );

  async function onDragEnd(event: DragEndEvent): Promise<void> {
    setDragging(null);
    lastDragEnd = Date.now();
    const pageId = String(event.active.id);
    const over = event.over ? String(event.over.id) : null;
    if (!over) return;

    const [zone, targetId] = over.split(':');
    let parentId: string | null = null;
    let beforeId: string | null = null;

    if (zone === 'before' && targetId) {
      const target = byId.get(targetId);
      if (!target || target.id === pageId) return;
      parentId = target.parentId;
      beforeId = target.id;
    } else if (zone === 'after' && targetId) {
      const target = byId.get(targetId);
      if (!target || target.id === pageId) return;
      parentId = target.parentId;
      // The next sibling after the target's own subtree; none means last.
      const at = tree.indexOf(target);
      const next = tree
        .slice(at + 1)
        .find((node) => node.depth <= target.depth && node.id !== pageId);
      beforeId = next && next.parentId === target.parentId ? next.id : null;
    } else if (zone === 'into' && targetId) {
      if (targetId === pageId) return;
      parentId = targetId;
    }

    await run(() => reorderPageAction({ pageId, parentId, beforeId }), {
      successMessage: null,
    });
  }

  return (
    <div className="pl-3">
      <div className="flex items-center justify-between pl-2 pr-1 pt-1">
        <p className="text-label text-ink-subtle">Documents</p>
        {canWrite ? <NewDocButton projectId={projectId} /> : null}
      </div>

      {tree.length === 0 ? (
        <p className="px-2 py-1 text-meta text-ink-subtle">No documents yet</p>
      ) : (
        <DndContext
          sensors={sensors}
          // The pointer decides, not the overlay's box: the rail can be transformed
          // (it slides in on phones), which offsets that box from the cursor.
          collisionDetection={pointerWithin}
          onDragStart={(event) => setDragging(String(event.active.id))}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            setDragging(null);
            lastDragEnd = Date.now();
          }}
        >
          <ul className="flex flex-col">
            {tree.map((node) => (
              <DocRow
                key={node.id}
                node={node}
                projectId={projectId}
                draggable={canWrite}
                dragging={dragging === node.id}
                dragActive={dragging !== null && dragging !== node.id}
                onNavigate={onNavigate}
              />
            ))}
            {canWrite ? <RootDropZone /> : null}
          </ul>

          {/* On <body>, so the rail's own transform can't misplace it. */}
          {typeof document === 'undefined'
            ? null
            : createPortal(
                <DragOverlay dropAnimation={null}>
                  {dragging ? (
                    <span className="pointer-events-none rounded border border-line-strong bg-surface-raised px-2 py-1 text-ui text-ink shadow-pop">
                      {byId.get(dragging)?.title ?? 'Document'}
                    </span>
                  ) : null}
                </DragOverlay>,
                document.body,
              )}
        </DndContext>
      )}
    </div>
  );
}

function NewDocButton({ projectId }: { projectId: string }) {
  const { run, pending } = useAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        // The action redirects to the new document, so there is nothing to say.
        void run(() => createPageAction({}, formDataOf({ projectId })), {
          successMessage: null,
        });
      }}
      aria-label="New document"
      className="rounded p-0.5 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink disabled:opacity-50"
    >
      <Plus className="size-3.5" aria-hidden />
    </button>
  );
}

function DocRow({
  node,
  projectId,
  draggable,
  dragging,
  dragActive,
  onNavigate,
}: {
  node: DocNode;
  projectId: string;
  draggable: boolean;
  dragging: boolean;
  /** Another row is being dragged: show this row's drop zones. */
  dragActive: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const href = `/projects/${projectId}/pages/${node.id}`;
  const active = pathname === href;
  const zones = { disabled: !draggable || !dragActive };
  const before = useDroppable({ id: `before:${node.id}`, ...zones });
  const into = useDroppable({ id: `into:${node.id}`, ...zones });
  const after = useDroppable({ id: `after:${node.id}`, ...zones });
  const drag = useDraggable({ id: node.id, disabled: !draggable });

  return (
    <li className={cn('relative', dragging && 'opacity-40')}>
      {/* Drop zones, only while dragging: top third above, middle inside, bottom third below. */}
      {dragActive && draggable ? (
        <>
          <div
            ref={before.setNodeRef}
            aria-hidden
            className="absolute inset-x-0 top-0 z-20 h-1/3"
          />
          <div
            ref={into.setNodeRef}
            aria-hidden
            className="absolute inset-x-0 top-1/3 z-20 h-1/3"
          />
          <div
            ref={after.setNodeRef}
            aria-hidden
            className="absolute inset-x-0 bottom-0 z-20 h-1/3"
          />
        </>
      ) : null}
      {before.isOver ? (
        <div aria-hidden className="absolute inset-x-0 -top-px z-10 h-0.5 rounded-full bg-accent" />
      ) : null}
      {after.isOver ? (
        <div
          aria-hidden
          className="absolute inset-x-0 -bottom-px z-10 h-0.5 rounded-full bg-accent"
        />
      ) : null}
      <div
        // The whole row drags; a 4 px move first, so a click still opens it.
        ref={drag.setNodeRef}
        {...(draggable ? drag.listeners : {})}
        style={{ paddingLeft: node.depth * 12 }}
        className={cn('rounded', into.isOver && 'ring-1 ring-inset ring-accent')}
      >
        <div className={cn(navRowClass(active), 'group justify-between')}>
          <span className="flex min-w-0 flex-1 items-center gap-1">
            {draggable ? (
              <button
                type="button"
                {...drag.listeners}
                {...drag.attributes}
                aria-label={`Reorder ${node.title}`}
                className="-ml-1 shrink-0 cursor-grab rounded text-ink-subtle opacity-0 transition-opacity hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
              >
                <GripVertical className="size-3.5" aria-hidden />
              </button>
            ) : null}
            <Link
              href={href}
              onClick={(event) => {
                if (Date.now() - lastDragEnd < 300) {
                  event.preventDefault();
                  return;
                }
                onNavigate?.();
              }}
              aria-current={active ? 'page' : undefined}
              // The browser's own link drag would fight the reorder drag.
              draggable={false}
              className="flex min-w-0 flex-1 items-center gap-1.5"
            >
              {node.icon ? (
                <span className="shrink-0 text-xs" aria-hidden>
                  {node.icon}
                </span>
              ) : (
                <FileText className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
              )}
              <span className="truncate">{node.title}</span>
            </Link>
          </span>
          {node.visibility !== 'internal' ? (
            <VisibilityChip
              visibility={node.visibility}
              compact
              className="shrink-0 opacity-70 group-hover:opacity-100"
            />
          ) : null}
        </div>
      </div>
    </li>
  );
}

/** Drop here to move a document back out to the top level. */
function RootDropZone() {
  const { setNodeRef, isOver } = useDroppable({ id: 'root:end' });
  return (
    <li
      ref={setNodeRef}
      aria-hidden
      className={cn('mt-0.5 h-4 rounded', isOver && 'bg-accent-weak ring-1 ring-inset ring-accent')}
    />
  );
}

export { NAV_ROW };
