import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { isUuid, type Actor } from '@radiona/shared';
import { db } from '../client';
import { clients, projectMembers, projects } from '../schema';

export type ClientRow = typeof clients.$inferSelect;
export interface ClientListItem extends ClientRow {
  projectCount: number;
}

function isOwnerAdmin(actor: Actor): boolean {
  return actor.orgRole === 'owner' || actor.orgRole === 'admin';
}

/**
 * Clients visible to the actor. Owner/admin see every client in the org; a
 * staff `member` sees only clients they have a project membership under. (Client
 * guests use the portal, not this listing.)
 */
export async function listClientsForActor(
  actor: Actor,
  { archived = false }: { archived?: boolean } = {},
): Promise<ClientListItem[]> {
  const archivedFilter = archived ? isNotNull(clients.archivedAt) : isNull(clients.archivedAt);
  const projectCount = sql<number>`count(distinct ${projects.id})::int`;

  if (isOwnerAdmin(actor)) {
    const rows = await db
      .select({ client: clients, projectCount })
      .from(clients)
      .leftJoin(projects, eq(projects.clientId, clients.id))
      .where(and(eq(clients.orgId, actor.orgId), archivedFilter))
      .groupBy(clients.id)
      .orderBy(desc(clients.createdAt));
    return rows.map((r) => ({ ...r.client, projectCount: r.projectCount }));
  }

  const rows = await db
    .select({ client: clients, projectCount })
    .from(clients)
    .innerJoin(projects, eq(projects.clientId, clients.id))
    .innerJoin(
      projectMembers,
      and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, actor.id)),
    )
    .where(and(eq(clients.orgId, actor.orgId), archivedFilter))
    .groupBy(clients.id)
    .orderBy(desc(clients.createdAt));
  return rows.map((r) => ({ ...r.client, projectCount: r.projectCount }));
}

export async function getClientById(id: string): Promise<ClientRow | undefined> {
  if (!isUuid(id)) return undefined;
  return db.query.clients.findFirst({ where: eq(clients.id, id) });
}

/** True if the actor is a member of any project under this client. */
export async function actorHasProjectInClient(actor: Actor, clientId: string): Promise<boolean> {
  const [row] = await db
    .select({ one: sql`1` })
    .from(projects)
    .innerJoin(
      projectMembers,
      and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, actor.id)),
    )
    .where(eq(projects.clientId, clientId))
    .limit(1);
  return Boolean(row);
}

export interface CreateClientInput {
  orgId: string;
  name: string;
  contactName?: string;
  contactEmail?: string;
  notes?: string;
}

export async function createClient(input: CreateClientInput): Promise<ClientRow> {
  const [row] = await db
    .insert(clients)
    .values({
      orgId: input.orgId,
      name: input.name,
      contactName: input.contactName || null,
      contactEmail: input.contactEmail || null,
      notes: input.notes || null,
    })
    .returning();
  if (!row) throw new Error('failed to create client');
  return row;
}

export async function updateClient(
  id: string,
  patch: Omit<CreateClientInput, 'orgId'>,
): Promise<void> {
  await db
    .update(clients)
    .set({
      name: patch.name,
      contactName: patch.contactName || null,
      contactEmail: patch.contactEmail || null,
      notes: patch.notes || null,
      updatedAt: new Date(),
    })
    .where(eq(clients.id, id));
}

export async function setClientArchived(id: string, archived: boolean): Promise<void> {
  await db
    .update(clients)
    .set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() })
    .where(eq(clients.id, id));
}
