import { and, eq, ne } from 'drizzle-orm';
import type { MemberGrants, MemberRole } from '@radiona/shared';
import { db } from '../client';
import { projectMembers, users } from '../schema';

export interface ProjectMemberItem {
  userId: string;
  name: string;
  email: string;
  kind: 'staff' | 'client';
  role: MemberRole;
  /** What they do here, e.g. "Designer". Display only. */
  title: string | null;
  avatarUrl: string | null;
  canEdit: boolean;
  canShare: boolean;
  canDelete: boolean;
  canSeeTime: boolean;
  canInvite: boolean;
}

export async function listProjectMembers(projectId: string): Promise<ProjectMemberItem[]> {
  return db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      kind: users.kind,
      role: projectMembers.role,
      title: projectMembers.title,
      avatarUrl: users.avatarUrl,
      canEdit: projectMembers.canEdit,
      canShare: projectMembers.canShare,
      canDelete: projectMembers.canDelete,
      canSeeTime: projectMembers.canSeeTime,
      canInvite: projectMembers.canInvite,
    })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .where(eq(projectMembers.projectId, projectId))
    .orderBy(users.name);
}

/** Org users not already on the project — candidates for the add-member picker. */
export async function listAddableUsers(
  orgId: string,
  projectId: string,
): Promise<{ id: string; name: string; email: string; kind: 'staff' | 'client' }[]> {
  const current = await db
    .select({ userId: projectMembers.userId })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId));
  const excluded = new Set(current.map((r) => r.userId));

  const all = await db
    .select({ id: users.id, name: users.name, email: users.email, kind: users.kind })
    .from(users)
    .where(eq(users.orgId, orgId))
    .orderBy(users.name);
  return all.filter((u) => !excluded.has(u.id));
}

export async function addProjectMember(
  projectId: string,
  userId: string,
  role: MemberRole,
): Promise<void> {
  await db
    .insert(projectMembers)
    .values({ projectId, userId, role })
    .onConflictDoUpdate({
      target: [projectMembers.projectId, projectMembers.userId],
      set: { role },
    });
}

export async function removeProjectMember(projectId: string, userId: string): Promise<void> {
  await db
    .delete(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)));
}

/** Guard: keep at least one lead on a project (used before demotion/removal). */
export async function otherLeadsExist(projectId: string, exceptUserId: string): Promise<boolean> {
  const [row] = await db
    .select({ userId: projectMembers.userId })
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.role, 'lead'),
        ne(projectMembers.userId, exceptUserId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function setMemberTitle(
  projectId: string,
  userId: string,
  title: string | null,
): Promise<void> {
  await db
    .update(projectMembers)
    .set({ title })
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)));
}

/** Set what a project member (role `member`) may do on the project. */
export async function setMemberGrants(
  projectId: string,
  userId: string,
  grants: MemberGrants,
): Promise<void> {
  await db
    .update(projectMembers)
    .set({
      canEdit: grants.edit,
      canShare: grants.share,
      canDelete: grants.delete,
      canSeeTime: grants.seeTime,
      canInvite: grants.invite,
    })
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)));
}
