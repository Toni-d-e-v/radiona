import 'server-only';
import {
  addProjectMember,
  createClient,
  createProject,
  getClientById,
  listClientsForActor,
  listProjectsForActor,
  recordActivity,
  searchAccessible,
  type SearchResult,
} from '@radiona/db';
import {
  apiCreateClientSchema,
  apiCreateProjectSchema,
  apiSearchSchema,
  canAccess,
  type Actor,
} from '@radiona/shared';
import { ApiError } from '@/lib/api-auth';
import { parseInput } from './parse';

/** Clients and projects for API callers. Same rules as the UI's server actions. */

export interface ApiClient {
  id: string;
  name: string;
  projectCount: number;
}

export async function listClients(actor: Actor): Promise<ApiClient[]> {
  const rows = await listClientsForActor(actor);
  return rows.map((c) => ({ id: c.id, name: c.name, projectCount: c.projectCount }));
}

export async function createClientFor(actor: Actor, input: unknown): Promise<ApiClient> {
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write')) {
    throw new ApiError(403, 'Only owners and admins can create clients');
  }
  const data = parseInput(apiCreateClientSchema, input);
  const client = await createClient({ orgId: actor.orgId, ...data });
  return { id: client.id, name: client.name, projectCount: 0 };
}

export interface ApiProject {
  id: string;
  name: string;
  status: string;
  description: string | null;
  clientId: string;
  clientName: string;
  updatedAt: string;
}

export async function listProjects(actor: Actor): Promise<ApiProject[]> {
  const rows = await listProjectsForActor(actor);
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    description: p.description,
    clientId: p.clientId,
    clientName: p.clientName,
    updatedAt: p.updatedAt.toISOString(),
  }));
}

export async function createProjectFor(actor: Actor, input: unknown): Promise<ApiProject> {
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write')) {
    throw new ApiError(403, 'Only owners and admins can create projects');
  }
  const data = parseInput(apiCreateProjectSchema, input);
  const client = await getClientById(data.clientId);
  if (!client || client.orgId !== actor.orgId) throw new ApiError(404, 'Client not found');

  const project = await createProject({
    clientId: client.id,
    name: data.name,
    description: data.description || undefined,
    status: data.status,
    createdBy: actor.id,
  });
  // As in the UI, the creator leads the project.
  await addProjectMember(project.id, actor.id, 'lead');
  await recordActivity({
    orgId: actor.orgId,
    projectId: project.id,
    actorId: actor.id,
    action: 'created',
    entityType: 'project',
    entityId: project.id,
  });
  return {
    id: project.id,
    name: project.name,
    status: project.status,
    description: project.description,
    clientId: client.id,
    clientName: client.name,
    updatedAt: project.updatedAt.toISOString(),
  };
}

export async function search(actor: Actor, input: unknown): Promise<SearchResult[]> {
  const { q } = parseInput(apiSearchSchema, input);
  return searchAccessible(actor, q);
}
