'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PinOff } from 'lucide-react';
import { StatusDot } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';
import { projectStatusTone } from '@/lib/status';
import { navRowClass } from './NavRow';
import { rememberProject, togglePinned, usePinned, useRecent } from './rail-prefs';
import type { RailClient, RailProject } from './RailTree';

/**
 * Pinned and recent projects above the client tree: the few you're working on,
 * one click away however long the tree gets.
 */
export function RailShortcuts({
  clients,
  onNavigate,
}: {
  clients: RailClient[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const pinned = usePinned();
  const recent = useRecent();

  const byId = useMemo(() => {
    const map = new Map<string, RailProject & { clientName: string }>();
    for (const client of clients) {
      for (const project of client.projects)
        map.set(project.id, { ...project, clientName: client.name });
    }
    return map;
  }, [clients]);

  const currentId = /^\/projects\/([0-9a-f-]{36})/.exec(pathname)?.[1] ?? null;
  useEffect(() => {
    if (currentId && byId.has(currentId)) rememberProject(currentId);
  }, [currentId, byId]);

  const pinnedProjects = pinned.flatMap((id) => byId.get(id) ?? []);
  const recentProjects = recent
    .filter((id) => !pinned.includes(id) && id !== currentId)
    .flatMap((id) => byId.get(id) ?? [])
    .slice(0, 3);

  if (pinnedProjects.length === 0 && recentProjects.length === 0) return null;

  const row = (project: RailProject & { clientName: string }, canUnpin: boolean) => {
    const active = pathname.startsWith(`/projects/${project.id}`);
    return (
      <li key={project.id} className="group/short flex items-center">
        <Link
          href={`/projects/${project.id}`}
          onClick={onNavigate}
          title={`${project.name} · ${project.clientName}`}
          className={cn(navRowClass(active), 'min-w-0 flex-1')}
        >
          <span aria-hidden className="flex shrink-0">
            <StatusDot tone={projectStatusTone(project.status ?? 'active')} />
          </span>
          <span className="min-w-0 flex-1 truncate">{project.name}</span>
          <span className="max-w-[40%] shrink truncate text-label text-ink-subtle">
            {project.clientName}
          </span>
        </Link>
        {canUnpin ? (
          <button
            type="button"
            onClick={() => togglePinned(project.id)}
            aria-label={`Unpin ${project.name}`}
            className="ml-0.5 rounded p-0.5 text-ink-subtle opacity-0 transition-opacity hover:text-ink focus-visible:opacity-100 group-hover/short:opacity-100"
          >
            <PinOff className="size-3.5" aria-hidden />
          </button>
        ) : null}
      </li>
    );
  };

  return (
    <div className="mt-5 flex flex-col gap-3">
      {pinnedProjects.length > 0 ? (
        <section aria-label="Pinned projects">
          <p className="px-2 pb-1 text-label text-ink-subtle">Pinned</p>
          <ul className="flex flex-col gap-0.5">{pinnedProjects.map((p) => row(p, true))}</ul>
        </section>
      ) : null}
      {recentProjects.length > 0 ? (
        <section aria-label="Recent projects">
          <p className="px-2 pb-1 text-label text-ink-subtle">Recent</p>
          <ul className="flex flex-col gap-0.5">{recentProjects.map((p) => row(p, false))}</ul>
        </section>
      ) : null}
    </div>
  );
}
