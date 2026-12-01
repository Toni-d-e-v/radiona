'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as Ariakit from '@ariakit/react';
import {
  Building2,
  CheckSquare,
  CircleDot,
  FileText,
  House,
  Inbox,
  MessageSquare,
  Receipt,
  Search,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { quickSearchAction, type QuickResult } from '@/server/search-actions';
import { useRecent } from './rail-prefs';
import type { RailClient } from './RailTree';

interface Item {
  key: string;
  label: string;
  detail?: string;
  href: string;
  icon: typeof FileText;
  group: string;
}

const RESULT_ICON = { page: FileText, task: CheckSquare, comment: MessageSquare } as const;

/**
 * ⌘K: jump to a project, client or screen at once, and search documents, tasks
 * and comments as you type. Everything it shows is already permission-filtered:
 * the rail's own tree, and the same search the search page uses.
 */
export function CommandPalette({
  clients,
  showFinance,
}: {
  clients: RailClient[];
  showFinance: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<QuickResult[]>([]);
  const [selected, setSelected] = useState(0);
  const recent = useRecent();
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    function onOpen(): void {
      setOpen(true);
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('radiona:command-palette', onOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('radiona:command-palette', onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
    }
  }, [open]);

  // Server search, debounced; the local matches show instantly meanwhile.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    let live = true;
    const timer = window.setTimeout(() => {
      void quickSearchAction(q).then((found) => {
        if (live) setResults(found);
      });
    }, 150);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const items = useMemo<Item[]>(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (text: string) => words.every((word) => text.toLowerCase().includes(word));
    const projects = clients.flatMap((client) =>
      client.projects.map((project) => ({ project, client })),
    );

    if (words.length === 0) {
      const byId = new Map(projects.map((entry) => [entry.project.id, entry]));
      const recentItems: Item[] = recent.flatMap((id) => {
        const entry = byId.get(id);
        return entry
          ? [
              {
                key: `p:${id}`,
                label: entry.project.name,
                detail: entry.client.name,
                href: `/projects/${id}`,
                icon: CircleDot,
                group: 'Recent',
              },
            ]
          : [];
      });
      const screens: Item[] = [
        { key: 's:home', label: 'Home', href: '/dashboard', icon: House, group: 'Go to' },
        { key: 's:inbox', label: 'Inbox', href: '/notifications', icon: Inbox, group: 'Go to' },
        {
          key: 's:work',
          label: 'My work',
          href: '/dashboard/tasks',
          icon: CircleDot,
          group: 'Go to',
        },
        ...(showFinance
          ? [{ key: 's:inv', label: 'Invoices', href: '/invoices', icon: Receipt, group: 'Go to' }]
          : []),
      ];
      return [...recentItems, ...screens];
    }

    const projectItems: Item[] = projects
      .filter(({ project, client }) => matches(`${project.name} ${client.name}`))
      .slice(0, 6)
      .map(({ project, client }) => ({
        key: `p:${project.id}`,
        label: project.name,
        detail: client.name,
        href: `/projects/${project.id}`,
        icon: CircleDot,
        group: 'Projects',
      }));
    const clientItems: Item[] = clients
      .filter((client) => matches(client.name))
      .slice(0, 4)
      .map((client) => ({
        key: `c:${client.id}`,
        label: client.name,
        href: `/clients/${client.id}`,
        icon: Building2,
        group: 'Clients',
      }));
    const found: Item[] = results.map((result, index) => ({
      key: `r:${index}:${result.link}`,
      label: result.title,
      detail: result.projectName,
      href: result.link,
      icon: RESULT_ICON[result.type],
      group: 'Documents, tasks and comments',
    }));
    const everywhere: Item = {
      key: 'search',
      label: `Search everything for “${query.trim()}”`,
      href: `/search?q=${encodeURIComponent(query.trim())}`,
      icon: Search,
      group: 'Search',
    };
    return [...projectItems, ...clientItems, ...found, everywhere];
  }, [clients, query, recent, results, showFinance]);

  useEffect(() => setSelected(0), [query, results.length]);
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${selected}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  function go(item: Item | undefined): void {
    if (!item) return;
    setOpen(false);
    router.push(item.href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelected((current) => Math.min(current + 1, items.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      go(items[selected]);
    }
  }

  let lastGroup = '';
  return (
    <Ariakit.Dialog
      open={open}
      onClose={() => setOpen(false)}
      backdrop={<div className="fixed inset-0 z-40 animate-fade-in bg-scrim/60" />}
      aria-label="Quick find"
      className="fixed left-1/2 top-[12vh] z-50 flex max-h-[70vh] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 flex-col animate-pop-in overflow-hidden rounded-lg border border-line bg-surface-raised shadow-pop"
    >
      <div className="flex items-center gap-2 border-b border-line px-3">
        <Search className="size-4 shrink-0 text-ink-subtle" aria-hidden />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Find a project, client, document or task…"
          aria-label="Find"
          aria-controls="command-palette-list"
          aria-activedescendant={items[selected] ? `cp-${selected}` : undefined}
          className="h-11 min-w-0 flex-1 bg-transparent text-ui text-ink outline-none placeholder:text-ink-subtle"
        />
        <kbd className="rounded border border-line px-1.5 text-label text-ink-subtle">Esc</kbd>
      </div>
      <ul
        ref={listRef}
        id="command-palette-list"
        role="listbox"
        aria-label="Results"
        className="min-h-0 flex-1 overflow-y-auto p-1.5"
      >
        {items.map((item, index) => {
          const header = item.group !== lastGroup ? item.group : null;
          lastGroup = item.group;
          return (
            <li key={item.key} role="presentation">
              {header ? (
                <p role="presentation" className="px-2 pb-1 pt-2 text-label text-ink-subtle">
                  {header}
                </p>
              ) : null}
              <div
                id={`cp-${index}`}
                role="option"
                aria-selected={index === selected}
                data-index={index}
                onMouseMove={() => setSelected(index)}
                onClick={() => go(item)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-ui',
                  index === selected ? 'bg-accent-weak text-ink' : 'text-ink-muted',
                )}
              >
                <item.icon className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.detail ? (
                  <span className="max-w-[40%] shrink-0 truncate text-label text-ink-subtle">
                    {item.detail}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </Ariakit.Dialog>
  );
}

/** Opens the palette from anywhere, e.g. the rail's search field. */
export function openCommandPalette(): void {
  window.dispatchEvent(new Event('radiona:command-palette'));
}
