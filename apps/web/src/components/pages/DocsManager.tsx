'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
import {
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  CornerLeftUp,
  FileText,
  GripVertical,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import type { PageTreeItem } from '@radiona/db';
import { IMPORT_EXTENSIONS, IMPORT_MAX_BYTES } from '@radiona/shared';
import { createPageAction, importPageAction, reorderPageAction } from '@/server/page-actions';
import { Button, Card, Input, RelativeDate, VisibilityChip } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { flattenDocs, filterTree, resolveDrop, type DocNode } from '@/components/shell/doc-tree';
import { cn } from '@/lib/cn';
import { formDataOf, useAction } from '@/lib/use-action';

const IMPORTABLE = new RegExp(`\\.(${IMPORT_EXTENSIONS.join('|')})$`, 'i');

/** Collapsed folders survive a reload, per project and per browser. */
function useCollapsed(projectId: string): [Set<string>, (next: Set<string>) => void] {
  const key = `radiona:docs-collapsed:${projectId}`;
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      if (Array.isArray(saved)) setCollapsed(new Set(saved.filter((v) => typeof v === 'string')));
    } catch {
      // A bad value just means everything starts open.
    }
  }, [key]);
  return [
    collapsed,
    (next) => {
      setCollapsed(next);
      localStorage.setItem(key, JSON.stringify([...next]));
    },
  ];
}

// The mouseup that drops a row must not also open it.
let lastDragEnd = 0;

/**
 * A project's documents as a file manager: a collapsible tree you can search,
 * drag to reorder or nest, and drop Markdown files onto to import them.
 */
export function DocsManager({
  projectId,
  pages,
  canWrite,
}: {
  projectId: string;
  pages: PageTreeItem[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const { run } = useAction();
  const tree = useMemo(() => flattenDocs(pages), [pages]);
  const byId = useMemo(() => new Map(tree.map((node) => [node.id, node])), [tree]);
  const [collapsed, setCollapsed] = useCollapsed(projectId);
  const [query, setQuery] = useState('');
  const [dragging, setDragging] = useState<string | null>(null);
  const [fileTarget, setFileTarget] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileDepth = useRef(0);

  const searching = query.trim().length > 0;
  const { shown, hits } = useMemo(() => filterTree(tree, query), [tree, query]);
  const parentOf = useMemo(() => new Map(tree.map((node) => [node.id, node.parentId])), [tree]);
  const visible = tree.filter((node) => {
    if (searching) return shown.has(node.id);
    for (let p = node.parentId; p; p = parentOf.get(p) ?? null) if (collapsed.has(p)) return false;
    return true;
  });
  const folders = tree.filter((node) => node.childCount > 0).map((node) => node.id);

  const toggle = (id: string) => {
    const next = new Set(collapsed);
    if (!next.delete(id)) next.add(id);
    setCollapsed(next);
  };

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
    const move = resolveDrop(tree, pageId, over);
    if (!move) return;
    // Dropping into a closed folder opens it, so the page doesn't seem to vanish.
    if (move.parentId && collapsed.has(move.parentId)) {
      const next = new Set(collapsed);
      next.delete(move.parentId);
      setCollapsed(next);
    }
    await run(() => reorderPageAction({ pageId, ...move }), { successMessage: null });
  }

  /** Files dropped from the computer become documents, under `parentId` if given. */
  async function importFiles(files: File[], parentId: string | null): Promise<void> {
    const usable = files.filter((file) => IMPORTABLE.test(file.name));
    const skipped = files.length - usable.length;
    if (usable.length === 0) {
      toast.error('Drop .md, .mdx or .txt files to import them.');
      return;
    }
    setImporting(true);
    let done = 0;
    for (const file of usable) {
      if (file.size > IMPORT_MAX_BYTES) {
        toast.error(`${file.name} is over 2 MB.`);
        continue;
      }
      const data = new FormData();
      data.set('projectId', projectId);
      data.set('file', file);
      data.set('stay', '1');
      if (parentId) data.set('parentId', parentId);
      const result = await importPageAction({}, data).catch(() => ({ error: 'Import failed.' }));
      if (result.error) toast.error(`${file.name}: ${result.error}`);
      else done += 1;
    }
    setImporting(false);
    if (parentId && collapsed.has(parentId)) {
      const next = new Set(collapsed);
      next.delete(parentId);
      setCollapsed(next);
    }
    if (done > 0) {
      toast.ok(
        `Imported ${done} ${done === 1 ? 'document' : 'documents'}${skipped ? `, skipped ${skipped} other ${skipped === 1 ? 'file' : 'files'}` : ''}.`,
      );
    }
    router.refresh();
  }

  const fileDrag = canWrite
    ? {
        onDragEnter: (event: React.DragEvent) => {
          if (!event.dataTransfer.types.includes('Files')) return;
          fileDepth.current += 1;
          setFileTarget((current) => current ?? 'root');
        },
        onDragLeave: (event: React.DragEvent) => {
          if (!event.dataTransfer.types.includes('Files')) return;
          fileDepth.current -= 1;
          if (fileDepth.current <= 0) setFileTarget(null);
        },
        onDragOver: (event: React.DragEvent) => {
          if (event.dataTransfer.types.includes('Files')) event.preventDefault();
        },
        onDrop: (event: React.DragEvent) => {
          if (!event.dataTransfer.types.includes('Files')) return;
          event.preventDefault();
          // The row under the pointer, read from the DOM: state may lag a fast drop.
          const row =
            event.target instanceof Element ? event.target.closest('[data-doc-id]') : null;
          const target = row?.getAttribute('data-doc-id') ?? null;
          fileDepth.current = 0;
          setFileTarget(null);
          void importFiles([...event.dataTransfer.files], target);
        },
      }
    : {};

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 basis-60">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-subtle"
            aria-hidden
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setQuery('');
            }}
            placeholder="Filter documents by title…"
            aria-label="Filter documents"
            className="pl-8"
          />
        </label>
        {folders.length > 0 && !searching ? (
          collapsed.size > 0 ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setCollapsed(new Set())}>
              <ChevronsUpDown />
              Expand all
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCollapsed(new Set(folders))}
            >
              <ChevronsDownUp />
              Collapse all
            </Button>
          )
        ) : null}
      </div>

      {searching ? (
        <p className="text-meta text-ink-muted">
          {hits.size} of {tree.length} {tree.length === 1 ? 'document' : 'documents'} match.{' '}
          <Link
            href={`/search?q=${encodeURIComponent(query.trim())}`}
            className="text-accent-ink hover:underline"
          >
            Search inside documents too
          </Link>
        </p>
      ) : null}

      <Card
        {...fileDrag}
        className={cn(
          'relative overflow-hidden',
          fileTarget === 'root' && 'ring-2 ring-inset ring-accent',
        )}
      >
        {fileTarget || importing ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-center gap-2 border-t border-line bg-surface-raised/95 px-4 py-2 text-meta text-ink">
            <Upload className="size-3.5" aria-hidden />
            {importing
              ? 'Importing…'
              : fileTarget === 'root'
                ? 'Drop .md, .mdx or .txt files to add them as documents'
                : `Drop to add them inside “${byId.get(fileTarget ?? '')?.title ?? ''}”`}
          </div>
        ) : null}

        {visible.length === 0 ? (
          <p className="px-4 py-6 text-center text-ui text-ink-muted">
            No document title matches “{query.trim()}”.
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={pointerWithin}
            onDragStart={(event) => setDragging(String(event.active.id))}
            onDragEnd={onDragEnd}
            onDragCancel={() => {
              setDragging(null);
              lastDragEnd = Date.now();
            }}
          >
            <ul role="tree" aria-label="Documents" className="divide-y divide-line">
              {visible.map((node) => (
                <DocRow
                  key={node.id}
                  node={node}
                  projectId={projectId}
                  canWrite={canWrite}
                  open={searching || !collapsed.has(node.id)}
                  hit={searching && hits.has(node.id)}
                  query={query}
                  onToggle={() => toggle(node.id)}
                  dragging={dragging === node.id}
                  dragActive={dragging !== null && dragging !== node.id}
                  fileOver={fileTarget === node.id}
                  onFileOver={(over) =>
                    setFileTarget((current) =>
                      over ? node.id : current === node.id ? 'root' : current,
                    )
                  }
                />
              ))}
            </ul>
            {canWrite && dragging ? <RootDrop /> : null}
            {typeof document === 'undefined'
              ? null
              : createPortal(
                  <DragOverlay dropAnimation={null}>
                    {dragging ? (
                      <span className="pointer-events-none inline-flex items-center gap-1.5 rounded border border-line-strong bg-surface-raised px-2 py-1 text-ui text-ink shadow-pop">
                        <FileText className="size-3.5 text-ink-subtle" aria-hidden />
                        {byId.get(dragging)?.title ?? 'Document'}
                      </span>
                    ) : null}
                  </DragOverlay>,
                  document.body,
                )}
          </DndContext>
        )}
      </Card>

      {canWrite ? (
        <p className="text-meta text-ink-subtle">
          Drag a document onto another to put it inside, or above and below to reorder. Drop .md or
          .txt files from your computer here to import them.
        </p>
      ) : null}
    </div>
  );
}

/** The title with the filter's words marked. */
function Highlight({ text, query }: { text: string; query: string }) {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return <>{text}</>;
  const pattern = new RegExp(
    `(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi',
  );
  return (
    <>
      {text.split(pattern).map((part, index) =>
        index % 2 === 1 ? (
          <mark key={index} className="rounded-sm bg-accent-weak text-accent-ink">
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

function DocRow({
  node,
  projectId,
  canWrite,
  open,
  hit,
  query,
  onToggle,
  dragging,
  dragActive,
  fileOver,
  onFileOver,
}: {
  node: DocNode;
  projectId: string;
  canWrite: boolean;
  open: boolean;
  hit: boolean;
  query: string;
  onToggle: () => void;
  dragging: boolean;
  dragActive: boolean;
  fileOver: boolean;
  onFileOver: (over: boolean) => void;
}) {
  const { run, pending } = useAction();
  const zones = { disabled: !canWrite || !dragActive };
  const before = useDroppable({ id: `before:${node.id}`, ...zones });
  const into = useDroppable({ id: `into:${node.id}`, ...zones });
  const after = useDroppable({ id: `after:${node.id}`, ...zones });
  const drag = useDraggable({ id: node.id, disabled: !canWrite });
  const href = `/projects/${projectId}/pages/${node.id}`;

  return (
    <li
      role="treeitem"
      data-doc-id={node.id}
      aria-expanded={node.childCount > 0 ? open : undefined}
      aria-level={node.depth + 1}
      className={cn('group relative', dragging && 'opacity-40')}
      onDragEnter={(event) => {
        if (event.dataTransfer.types.includes('Files')) onFileOver(true);
      }}
    >
      {dragActive && canWrite ? (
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
      {/* One faint guide per level, so nesting reads at a glance. */}
      {Array.from({ length: node.depth }, (_, level) => (
        <span
          key={level}
          aria-hidden
          className="pointer-events-none absolute inset-y-0 border-l border-line"
          // Under the parent's chevron: row padding, then grip and gap when draggable.
          style={{ left: 8 + level * 20 + (canWrite ? 22 : 0) + 9 }}
        />
      ))}
      {before.isOver ? (
        <div aria-hidden className="absolute inset-x-2 -top-px z-10 h-0.5 rounded-full bg-accent" />
      ) : null}
      {after.isOver ? (
        <div
          aria-hidden
          className="absolute inset-x-2 -bottom-px z-10 h-0.5 rounded-full bg-accent"
        />
      ) : null}

      <div
        ref={drag.setNodeRef}
        {...(canWrite ? drag.listeners : {})}
        className={cn(
          'flex items-center gap-2 py-2 pr-3 transition-colors hover:bg-surface-sunken',
          (into.isOver || fileOver) && 'bg-accent-weak ring-1 ring-inset ring-accent',
          hit && 'bg-accent-weak/40',
        )}
        style={{ paddingLeft: 8 + node.depth * 20 }}
      >
        {canWrite ? (
          <span
            {...drag.attributes}
            aria-label={`Move ${node.title}`}
            className="shrink-0 cursor-grab text-ink-subtle opacity-0 transition-opacity group-hover:opacity-100"
          >
            <GripVertical className="size-3.5" aria-hidden />
          </span>
        ) : null}
        {node.childCount > 0 ? (
          <button
            type="button"
            aria-label={open ? `Collapse ${node.title}` : `Expand ${node.title}`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onToggle}
            className="shrink-0 rounded p-0.5 text-ink-subtle hover:bg-surface hover:text-ink"
          >
            <ChevronRight
              className={cn('size-3.5 transition-transform', open && 'rotate-90')}
              aria-hidden
            />
          </button>
        ) : (
          <span className="w-[1.125rem] shrink-0" aria-hidden />
        )}
        {node.icon ? (
          <span className="shrink-0" aria-hidden>
            {node.icon}
          </span>
        ) : (
          <FileText className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
        )}
        <Link
          href={href}
          draggable={false}
          onClick={(event) => {
            if (Date.now() - lastDragEnd < 300) event.preventDefault();
          }}
          className="min-w-0 flex-1 truncate text-ui text-ink hover:underline"
        >
          <Highlight text={node.title} query={query} />
        </Link>
        {node.childCount > 0 ? (
          <span className="shrink-0 text-meta tabular text-ink-subtle">{node.childCount}</span>
        ) : null}
        {canWrite ? (
          <button
            type="button"
            aria-label={`New document inside ${node.title}`}
            disabled={pending}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() =>
              void run(() => createPageAction({}, formDataOf({ projectId, parentId: node.id })), {
                successMessage: null,
              })
            }
            className="shrink-0 rounded p-0.5 text-ink-subtle opacity-0 transition-opacity hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
          >
            <Plus className="size-3.5" aria-hidden />
          </button>
        ) : null}
        <VisibilityChip visibility={node.visibility} className="hidden shrink-0 sm:inline-flex" />
        <RelativeDate
          date={node.updatedAt}
          className="hidden w-20 shrink-0 text-right text-meta sm:block"
        />
      </div>
    </li>
  );
}

/** Below the list while dragging: move a document back to the top level. */
function RootDrop() {
  const { setNodeRef, isOver } = useDroppable({ id: 'root:end' });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex h-10 items-center justify-center gap-1.5 border-t border-dashed border-line text-meta text-ink-subtle',
        isOver && 'bg-accent-weak text-ink',
      )}
    >
      <CornerLeftUp className="size-3.5" aria-hidden />
      Move to the top level
    </div>
  );
}
