import { and, eq, inArray, sql } from 'drizzle-orm';
import { isUuid } from '@radiona/shared';
import { db } from '../client';
import { clientMembers, projectMembers, projects, users } from '../schema';

/**
 * Staff assigned to a whole client (see the `client_members` table). Adding and
 * removing keep the client's project memberships in step, in one transaction.
 */

export interface ClientMemberItem {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: 'lead' | 'member';
}

export async function listClientMembers(clientId: string): Promise<ClientMemberItem[]> {
  if (!isUuid(clientId)) return [];
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
      role: clientMembers.role,
    })
    .from(clientMembers)
    .innerJoin(users, eq(users.id, clientMembers.userId))
    .where(eq(clientMembers.clientId, clientId))
    .orderBy(users.name);
  return rows.map((row) => ({ ...row, role: row.role === 'lead' ? 'lead' : 'member' }));
}

/** Team members (not owners or admins, who see everything) not yet on the client. */
export async function listClientMemberCandidates(
  orgId: string,
  clientId: string,
): Promise<{ id: string; name: string; email: string }[]> {
  const current = new Set((await listClientMembers(clientId)).map((m) => m.userId));
  const staff = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(and(eq(users.orgId, orgId), eq(users.kind, 'staff'), eq(users.orgRole, 'member')))
    .orderBy(users.name);
  return staff.filter((user) => !current.has(user.id));
}

async function clientProjectIds(clientId: string): Promise<string[]> {
  const rows = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.clientId, clientId));
  return rows.map((row) => row.id);
}

/**
 * Assign someone to the client: on every existing project now, and on new ones
 * as they're made. An existing membership is only ever raised (member → lead),
 * never lowered, so per-project choices survive.
 */
export async function addClientMember(input: {
  clientId: string;
  userId: string;
  role: 'lead' | 'member';
  createdBy: string;
}): Promise<void> {
  const projectIds = await clientProjectIds(input.clientId);
  await db.transaction(async (tx) => {
    await tx
      .insert(clientMembers)
      .values(input)
      .onConflictDoUpdate({
        target: [clientMembers.clientId, clientMembers.userId],
        set: { role: input.role, updatedAt: new Date() },
      });
    if (projectIds.length === 0) return;
    await tx
      .insert(projectMembers)
      .values(
        projectIds.map((projectId) => ({ projectId, userId: input.userId, role: input.role })),
      )
      .onConflictDoUpdate({
        target: [projectMembers.projectId, projectMembers.userId],
        set: {
          role: sql`case when excluded.role = 'lead' then 'lead'::member_role else ${projectMembers.role} end`,
        },
      });
  });
}

/** Projects of the client where this person is the only lead: removing them would orphan it. */
export async function projectsOnlyLedBy(clientId: string, userId: string): Promise<string[]> {
  const projectIds = await clientProjectIds(clientId);
  if (projectIds.length === 0) return [];
  const leads = await db
    .select({
      projectId: projectMembers.projectId,
      userId: projectMembers.userId,
      name: projects.name,
    })
    .from(projectMembers)
    .innerJoin(projects, eq(projects.id, projectMembers.projectId))
    .where(and(inArray(projectMembers.projectId, projectIds), eq(projectMembers.role, 'lead')));
  const byProject = new Map<string, { name: string; userIds: string[] }>();
  for (const lead of leads) {
    const entry = byProject.get(lead.projectId) ?? { name: lead.name, userIds: [] };
    entry.userIds.push(lead.userId);
    byProject.set(lead.projectId, entry);
  }
  return [...byProject.values()]
    .filter((entry) => entry.userIds.length === 1 && entry.userIds[0] === userId)
    .map((entry) => entry.name);
}

/** Take someone off the client and off all of its projects. */
export async function removeClientMember(clientId: string, userId: string): Promise<void> {
  const projectIds = await clientProjectIds(clientId);
  await db.transaction(async (tx) => {
    await tx
      .delete(clientMembers)
      .where(and(eq(clientMembers.clientId, clientId), eq(clientMembers.userId, userId)));
    if (projectIds.length > 0) {
      await tx
        .delete(projectMembers)
        .where(
          and(inArray(projectMembers.projectId, projectIds), eq(projectMembers.userId, userId)),
        );
    }
  });
}

/** Whether someone is assigned to the client as a whole. */
export async function isClientMember(clientId: string, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ one: sql`1` })
    .from(clientMembers)
    .where(and(eq(clientMembers.clientId, clientId), eq(clientMembers.userId, userId)))
    .limit(1);
  return Boolean(row);
}
