import { hashPassword } from '@radiona/shared/auth';
import { and, eq } from 'drizzle-orm';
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
  { ok: true; user: UserRow } | { ok: false; reason: 'invalid' | 'expired' | 'accepted' };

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
    const orgRole = isClientGuest ? null : (inv.orgRole ?? (inv.projectId ? 'member' : 'member'));

    const existing = await tx.query.users.findFirst({
      where: and(eq(users.orgId, inv.orgId), eq(users.email, inv.email)),
    });

    let user: UserRow;
    if (existing) {
      const [updated] = await tx
        .update(users)
        .set({
          name: input.name,
          passwordHash,
          // Never downgrade an existing staff user to client via an invite.
          kind: existing.kind === 'client' ? kind : existing.kind,
          orgRole: existing.orgRole ?? orgRole,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.id))
        .returning();
      if (!updated) throw new Error('failed to update invited user');
      user = updated;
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

    return { ok: true, user };
  });
}
