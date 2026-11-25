import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { listProjectsForActor } from '@radiona/db';
import { requireClient } from '@/lib/guards';

export const dynamic = 'force-dynamic';

export default async function PortalHome() {
  const actor = await requireClient();
  // Membership-scoped: a client only ever gets their client_guest projects.
  const projects = await listProjectsForActor(actor);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
          Your projects
        </h1>
        <p className="mt-2 text-sm text-ink-muted">Everything shared with you, in one place.</p>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">Nothing shared yet</p>
          <p className="mt-1 text-sm text-ink-muted">
            When your team shares a project with you, it’ll appear here.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/portal/projects/${project.id}`}
                className="group flex items-center justify-between gap-4 rounded-lg border border-line bg-surface px-5 py-4 transition-colors hover:border-accent/40 hover:bg-surface-sunken"
              >
                <span className="min-w-0">
                  <span className="block truncate font-display text-lg font-semibold text-ink">
                    {project.name}
                  </span>
                  <span className="block truncate text-sm text-ink-muted">
                    {project.clientName}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent-ink" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
