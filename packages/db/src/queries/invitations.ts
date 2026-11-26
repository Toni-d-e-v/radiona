import { isUuid } from '@radiona/shared';
import { hashPassword, verifyPassword } from '@radiona/shared/auth';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../client';
import { invitations, projectMembers, users } from '../schema';
import type { UserRow } from './users';

export type InvitationRow = typeof invitations.$inferSelect;

export interface CreateInvitationInput {
  orgId: string;
  email: string;
  token: string;
  expiresAt: Date;
  invitedBy: string;
  orgRole?: 'admin' | 'member';
  projectId?: string;
  memberRole?: 'lead' | 'member' | 'client_guest';
}

export async function createInvitation(input: CreateInvitationInput): Promise<InvitationRow> {
  const [row] = await db
    .insert(invitations)
    .values({
      orgId: input.orgId,
      email: input.email,
      token: input.token,
      expiresAt: input.expiresAt,
      invitedBy: input.invitedBy,
      orgRole: input.orgRole,
      projectId: input.projectId,
      memberRole: input.memberRole,
    })
    .returning();
  if (!row) throw new Error('failed to create invitation');
  return row;
}

export async function getInvitationByToken(token: string): Promise<InvitationRow | undefined> {
  return db.query.invitations.findFirst({ where: eq(invitations.token, token) });
}

export interface AcceptInvitationInput {
  token: string;
  name: string;
  password: string;
}

export type AcceptInvitationResult =
  | { ok: true; user: UserRow }
  | { ok: false; reason: 'invalid' | 'expired' | 'accepted' | 'wrong_password' | 'kind' };

/**
 * Accept an invitation: create-or-activate the invited user, set their password
 * and name, apply the org role and/or project membership the invite grants, and
 * mark the invitation consumed. All in one transaction.
 */
export async function acceptInvitation(
  input: AcceptInvitationInput,
): Promise<AcceptInvitationResult> {
  const passwordHash = await hashPassword(input.password);

  return db.transaction(async (tx) => {
    const inv = await tx.query.invitations.findFirst({
      where: eq(invitations.token, input.token),
    });
    if (!inv) return { ok: false, reason: 'invalid' };
    if (inv.acceptedAt) return { ok: false, reason: 'accepted' };
    if (inv.expiresAt.getTime() < Date.now()) return { ok: false, reason: 'expired' };

    const isClientGuest = inv.memberRole === 'client_guest';
    const kind = isClientGuest ? 'client' : 'staff';
    const orgRole = isClientGuest ? null : (inv.orgRole ?? 'member');

    const existing = await tx.query.users.findFirst({
      where: and(eq(users.orgId, inv.orgId), eq(users.email, inv.email)),
    });

    let user: UserRow;
    if (existing) {
      // A client never becomes staff (or the reverse) through an invite.
      if (existing.kind !== kind) return { ok: false, reason: 'kind' };
      if (existing.passwordHash) {
        // The account is already in use: prove ownership, never overwrite it.
        if (!(await verifyPassword(input.password, existing.passwordHash))) {
          return { ok: false, reason: 'wrong_password' };
        }
        user = existing;
      } else {
        const [updated] = await tx
          .update(users)
          .set({
            name: input.name,
            passwordHash,
            orgRole: existing.orgRole ?? orgRole,
            updatedAt: new Date(),
          })
          .where(eq(users.id, existing.id))
          .returning();
        if (!updated) throw new Error('failed to update invited user');
        user = updated;
      }
    } else {
      const [created] = await tx
        .insert(users)
        .values({
          orgId: inv.orgId,
          email: inv.email,
          name: input.name,
          passwordHash,
          kind,
          orgRole,
        })
        .returning();
      if (!created) throw new Error('failed to create invited user');
      user = created;
    }

    if (inv.projectId && inv.memberRole) {
      await tx
        .insert(projectMembers)
        .values({ projectId: inv.projectId, userId: user.id, role: inv.memberRole })
        .onConflictDoUpdate({
          target: [projectMembers.projectId, projectMembers.userId],
          set: { role: inv.memberRole },
        });
    }

    await tx.update(invitations).set({ acceptedAt: new Date() }).where(eq(invitations.id, inv.id));

    // One invitation can cover several projects: the others for the same address,
    // sent with it, are accepted together. Following this link proves the same
    // inbox they were all sent to.
    if (isClientGuest) {
      const siblings = await tx
        .select()
        .from(invitations)
        .where(
          and(
            eq(invitations.orgId, inv.orgId),
            eq(invitations.email, inv.email),
            eq(invitations.memberRole, 'client_guest'),
            isNull(invitations.acceptedAt),
            gt(invitations.expiresAt, new Date()),
          ),
        );
      for (const sibling of siblings) {
        if (!sibling.projectId) continue;
        await tx
          .insert(projectMembers)
          .values({ projectId: sibling.projectId, userId: user.id, role: 'client_guest' })
          .onConflictDoNothing();
        await tx
          .update(invitations)
          .set({ acceptedAt: new Date() })
          .where(eq(invitations.id, sibling.id));
      }
    }

    return { ok: true, user };
  });
}

export interface PendingInvitation {
  id: string;
  email: string;
  orgRole: InvitationRow['orgRole'];
  memberRole: InvitationRow['memberRole'];
  expiresAt: Date;
}

/** Unaccepted, unexpired invitations — org-wide, or for one project. */
export async function listPendingInvitations(
  orgId: string,
  projectId?: string,
): Promise<PendingInvitation[]> {
  return db
    .select({
      id: invitations.id,
      email: invitations.email,
      orgRole: invitations.orgRole,
      memberRole: invitations.memberRole,
      expiresAt: invitations.expiresAt,
    })
    .from(invitations)
    .where(
      and(
        eq(invitations.orgId, orgId),
        isNull(invitations.acceptedAt),
        gt(invitations.expiresAt, new Date()),
        projectId ? eq(invitations.projectId, projectId) : undefined,
      ),
    )
    .orderBy(desc(invitations.createdAt));
}

export async function getInvitationById(id: string): Promise<InvitationRow | undefined> {
  if (!isUuid(id)) return undefined;
  return db.query.invitations.findFirst({ where: eq(invitations.id, id) });
}

export async function deleteInvitation(id: string): Promise<void> {
  await db.delete(invitations).where(eq(invitations.id, id));
}
