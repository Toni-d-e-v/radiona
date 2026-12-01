import {
  getRunningTimerDetail,
  listClientsForActor,
  listProjectsForActor,
  unreadNotificationCount,
} from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { getSignedInUser } from '@/lib/session';
import { requireStaff, isOwnerAdmin } from '@/lib/guards';
import { AppShell } from '@/components/AppShell';
import { RailProvider, type RailData } from '@/components/shell/Rail';

export const dynamic = 'force-dynamic';

/**
 * Loads everything the shell needs, once per navigation, so the rail can show
 * the client tree, the unread count, and any running timer on every screen
 * without each page re-fetching them.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireStaff();

  const [user, clients, projects, timer, unreadCount] = await Promise.all([
    getSignedInUser(),
    listClientsForActor(actor),
    listProjectsForActor(actor),
    getRunningTimerDetail(actor.id),
    unreadNotificationCount(actor.id),
  ]);

  const rail: RailData = {
    clients: clients.map((client) => ({
      id: client.id,
      name: client.name,
      projects: projects
        .filter((project) => project.clientId === client.id)
        .map((project) => ({
          id: project.id,
          name: project.name,
          clientId: project.clientId,
          status: project.status,
        })),
    })),
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      clientName: project.clientName,
    })),
    timer: timer
      ? {
          id: timer.id,
          projectId: timer.projectId,
          projectName: timer.projectName,
          clientName: timer.clientName,
          description: timer.description,
          startedAtMs: timer.startedAt.getTime(),
        }
      : null,
    unreadCount,
    canCreateClients: canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write'),
    showFinance: canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'read'),
    showSettings: isOwnerAdmin(actor),
  };

  return (
    <RailProvider>
      <AppShell
        actor={actor}
        userName={user?.name ?? 'You'}
        avatarUrl={user?.avatarUrl ?? null}
        rail={rail}
      >
        {children}
      </AppShell>
    </RailProvider>
  );
}
