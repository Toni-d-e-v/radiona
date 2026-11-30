import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getClientById, getMembership, getProjectById } from '@radiona/db';
import {
  canAccess,
  canSeeProjectTime,
  canShareWithClient,
  type Action,
  type Actor,
  type MemberGrants,
  type MemberRole,
} from '@radiona/shared';
import { requireStaff } from './guards';

const loadProject = cache(async (id: string) => {
  const project = await getProjectById(id);
  if (!project) return null;
  const client = await getClientById(project.clientId);
  return client ? { project, client } : null;
});

export interface ProjectContext {
  actor: Actor;
  project: NonNullable<Awaited<ReturnType<typeof getProjectById>>>;
  client: NonNullable<Awaited<ReturnType<typeof getClientById>>>;
  membership: MemberRole | null;
  grants: MemberGrants | undefined;
  canWrite: boolean;
  /** May show things to the client: Client/Public, publishing, sharing. */
  canShare: boolean;
  /** Sees everyone's time on the project, not only their own. */
  canSeeTime: boolean;
}

/**
 * Every page under /projects/[id] calls this itself. The layout's check is not
 * enough: layouts and pages render in parallel, so a page that loads data without
 * its own check streams it to a user the layout is busy rejecting.
 */
export async function requireProject(id: string, action: Action = 'read'): Promise<ProjectContext> {
  const actor = await requireStaff();
  const loaded = await loadProject(id);
  if (!loaded || loaded.client.orgId !== actor.orgId) notFound();

  const { role: membership, grants } = await getMembership(loaded.project.id, actor.id);
  const resource = { type: 'project' as const, orgId: loaded.client.orgId, membership, grants };
  if (!canAccess(actor, resource, action)) notFound();

  return {
    actor,
    ...loaded,
    membership,
    grants,
    canWrite: canAccess(actor, resource, 'write'),
    canShare: canShareWithClient(actor, resource),
    canSeeTime: canSeeProjectTime(actor, resource),
  };
}
