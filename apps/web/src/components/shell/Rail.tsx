'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  CircleDot,
  Clock,
  House,
  Inbox,
  LibraryBig,
  Menu as MenuIcon,
  PanelLeftClose,
  Receipt,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { NavRow } from './NavRow';
import { RailTree, type RailClient } from './RailTree';
import { RailShortcuts } from './RailShortcuts';
import { CommandPalette, openCommandPalette } from './CommandPalette';
import { TimerWidget, type RunningTimer } from './TimerWidget';
import { CreateMenu, type CreateTarget } from './CreateMenu';
import { cn } from '@/lib/cn';

export interface RailData {
  clients: RailClient[];
  projects: CreateTarget[];
  timer: RunningTimer | null;
  unreadCount: number;
  canCreateClients: boolean;
  showFinance: boolean;
  showSettings: boolean;
}

const STORAGE_KEY = 'radiona:rail:collapsed';

interface RailApi {
  collapsed: boolean;
  toggleCollapsed: () => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
}

const RailContext = createContext<RailApi | null>(null);

function useRail(): RailApi {
  const api = useContext(RailContext);
  if (!api) throw new Error('Rail components must be used inside <RailProvider>');
  return api;
}

/**
 * Holds rail visibility so the rail and its trigger — which live in different
 * corners of the layout — stay in sync.
 */
export function RailProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(STORAGE_KEY) === '1');
    } catch {
      // Storage unavailable — start expanded.
    }
  }, []);

  const api = useMemo<RailApi>(
    () => ({
      collapsed,
      drawerOpen,
      setDrawerOpen,
      toggleCollapsed: () =>
        setCollapsed((current) => {
          const next = !current;
          try {
            window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
          } catch {
            // Non-fatal.
          }
          return next;
        }),
    }),
    [collapsed, drawerOpen],
  );

  // ⌘\ collapses the rail, as in every tool that has one.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if ((event.metaKey || event.ctrlKey) && event.key === '\\') {
        event.preventDefault();
        api.toggleCollapsed();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [api]);

  return <RailContext.Provider value={api}>{children}</RailContext.Provider>;
}

/** Opens the drawer on small screens, or restores a collapsed rail on large ones. */
export function RailTrigger() {
  const { collapsed, toggleCollapsed, setDrawerOpen } = useRail();

  return (
    <>
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        aria-label="Open navigation"
        className="rounded p-1.5 text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink lg:hidden"
      >
        <MenuIcon className="size-4" aria-hidden />
      </button>

      {collapsed ? (
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label="Show navigation"
          title="Show navigation (⌘\)"
          className="hidden rounded p-1.5 text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink lg:block"
        >
          <MenuIcon className="size-4" aria-hidden />
        </button>
      ) : null}
    </>
  );
}

/**
 * The single navigation column.
 *
 * Three zones, in the order people reach for them: global surfaces at the top,
 * the client → project → document tree in the middle (the spine of the product),
 * and the running timer plus the user at the bottom, always visible and never in
 * the way.
 *
 * This replaces a global sidebar plus a second project sidebar — 464px of chrome
 * that also duplicated its own vocabulary.
 */
export function Rail({ data, userSlot }: { data: RailData; userSlot: React.ReactNode }) {
  const { collapsed, toggleCollapsed, drawerOpen, setDrawerOpen } = useRail();

  return (
    <>
      <CommandPalette clients={data.clients} showFinance={data.showFinance} />
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 border-r border-line bg-surface lg:flex lg:flex-col',
          collapsed ? 'lg:hidden' : 'w-60',
        )}
      >
        <RailBody data={data} userSlot={userSlot} onCollapse={toggleCollapsed} />
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 animate-fade-in bg-scrim/60"
          />
          <div className="absolute inset-y-0 left-0 flex w-72 animate-fade-in flex-col border-r border-line bg-surface">
            <RailBody
              data={data}
              userSlot={userSlot}
              onNavigate={() => setDrawerOpen(false)}
              onClose={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}

function RailBody({
  data,
  userSlot,
  onNavigate,
  onCollapse,
  onClose,
}: {
  data: RailData;
  userSlot: React.ReactNode;
  onNavigate?: () => void;
  onCollapse?: () => void;
  onClose?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex min-w-0 flex-1 items-center gap-2 text-h3 tracking-tight text-ink"
        >
          <span className="size-2 shrink-0 rotate-45 rounded-[1px] bg-accent" aria-hidden />
          <span className="truncate">radiona</span>
        </Link>
        {onCollapse ? (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Hide navigation"
            title="Hide navigation (⌘\)"
            className="rounded p-1 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            <PanelLeftClose className="size-4" aria-hidden />
          </button>
        ) : null}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded p-1 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {/* Zone 1 — global. Search is a control, not a destination. */}
        <nav aria-label="Workspace" className="flex flex-col gap-0.5">
          <Link
            href="/search"
            onClick={(event) => {
              // A plain click opens quick find; a modified click still opens the page.
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              onNavigate?.();
              openCommandPalette();
            }}
            className="mb-1 flex h-7 items-center gap-2 rounded-sm border border-line-strong bg-canvas px-2 text-ui text-ink-subtle transition-colors hover:border-accent hover:text-ink"
          >
            <Search className="size-3.5 shrink-0" aria-hidden />
            <span className="flex-1 text-left">Search…</span>
            <kbd className="text-label text-ink-subtle">⌘K</kbd>
          </Link>

          <NavRow
            href="/dashboard"
            icon={House}
            label="Home"
            active={pathname === '/dashboard'}
            onNavigate={onNavigate}
          />
          <NavRow
            href="/notifications"
            icon={Inbox}
            label="Inbox"
            badge={data.unreadCount}
            active={pathname === '/notifications'}
            onNavigate={onNavigate}
          />
          <NavRow
            href="/dashboard/tasks"
            icon={CircleDot}
            label="My work"
            active={pathname === '/dashboard/tasks'}
            onNavigate={onNavigate}
          />
          {data.showFinance ? (
            <>
              <p className="mt-4 px-2 pb-1 text-label text-ink-subtle">Finance</p>
              <NavRow
                href="/invoices"
                icon={Receipt}
                label="Invoices"
                active={pathname.startsWith('/invoices')}
                onNavigate={onNavigate}
              />
              <NavRow
                href="/dashboard/time"
                icon={Clock}
                label="Time report"
                active={pathname === '/dashboard/time'}
                onNavigate={onNavigate}
              />
            </>
          ) : null}
          {data.showSettings ? (
            <>
              <p className="mt-4 px-2 pb-1 text-label text-ink-subtle">Workspace</p>
              <NavRow
                href="/templates"
                icon={LibraryBig}
                label="Templates"
                active={pathname.startsWith('/templates')}
                onNavigate={onNavigate}
              />
              <NavRow
                href="/dashboard/activity"
                icon={Activity}
                label="Activity"
                active={pathname === '/dashboard/activity'}
                onNavigate={onNavigate}
              />
              <NavRow
                href="/settings/organization"
                icon={Settings}
                label="Settings"
                active={pathname.startsWith('/settings')}
                onNavigate={onNavigate}
              />
            </>
          ) : null}
        </nav>

        <RailShortcuts clients={data.clients} onNavigate={onNavigate} />

        {/* Zone 2 — the spine. */}
        <div className="mt-5 flex flex-col gap-1">
          <div className="flex items-center justify-between pl-2 pr-1">
            <Link
              href="/clients"
              onClick={onNavigate}
              className="text-label text-ink-subtle transition-colors hover:text-ink"
            >
              Clients
            </Link>
            <CreateMenu
              clients={data.clients.map((client) => ({ id: client.id, name: client.name }))}
              projects={data.projects}
              canCreateClients={data.canCreateClients}
            />
          </div>
          <RailTree clients={data.clients} onNavigate={onNavigate} />
        </div>
      </div>

      {/* Zone 3 — always visible, never in the way. */}
      <div className="shrink-0 border-t border-line p-2">
        <TimerWidget timer={data.timer} />
        <div className={cn('flex items-center gap-1', data.timer && 'mt-2')}>
          <div className="min-w-0 flex-1">{userSlot}</div>
        </div>
      </div>
    </div>
  );
}
