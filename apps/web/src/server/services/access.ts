import 'server-only';
import { getClientById, getMembership, getProjectById } from '@radiona/db';
import {
  canAccess,
  type Action,
  type Actor,
  type MemberGrants,
  type MemberRole,
} from '@radiona/shared';
import { ApiError } from '@/lib/api-auth';

/**
 * Shared lookups for the machine-facing services (REST, MCP, GitHub sync). They
 * mirror `requireProject` in lib/project-access.ts but throw `ApiError` instead of
 * rendering a 404 page. A resource the caller can't see is reported as not found,
 * so its existence doesn't leak.
 */

export interface ProjectAccess {
  project: NonNullable<Awaited<ReturnType<typeof getProjectById>>>;
  orgId: string;
  membership: MemberRole | null;
  grants: MemberGrants | undefined;
}

export async function projectFor(
  actor: Actor,
  projectId: string,
  action: Action = 'read',
): Promise<ProjectAccess> {
  const project = await getProjectById(projectId);
  const client = project ? await getClientById(project.clientId) : undefined;
  if (!project || !client || client.orgId !== actor.orgId) {
    throw new ApiError(404, 'Project not found');
  }
  const { role: membership, grants } = await getMembership(project.id, actor.id);
  const resource = { type: 'project' as const, orgId: client.orgId, membership, grants };
  if (!canAccess(actor, resource, 'read')) throw new ApiError(404, 'Project not found');
  if (!canAccess(actor, resource, action)) {
    throw new ApiError(403, 'You can’t change this project');
  }
  return { project, orgId: client.orgId, membership, grants };
}
