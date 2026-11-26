import 'server-only';
import { cache } from 'react';
import { getUserById } from '@radiona/db';
import type { Actor } from '@radiona/shared';
import { auth } from '@/auth';

export interface SignedInUser extends Actor {
  name: string;
  email: string;
  avatarUrl: string | null;
  emailNotifications: boolean;
}

/**
 * The signed-in user, read from the database once per request. The JWT only says
 * who signed in: role, kind and existence come from the row, and a session minted
 * before the last password change is rejected.
 */
export const getSignedInUser = cache(async (): Promise<SignedInUser | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await getUserById(session.user.id);
  if (!user || user.sessionVersion !== session.user.sessionVersion) return null;
  return {
    id: user.id,
    orgId: user.orgId,
    kind: user.kind,
    orgRole: user.orgRole,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    emailNotifications: user.emailNotifications,
  };
});

/**
 * The current actor for authorization, or null if unauthenticated. This is the
 * `Actor` every server-side `canAccess` call is built from.
 */
export async function getActor(): Promise<Actor | null> {
  const user = await getSignedInUser();
  if (!user) return null;
  return { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole };
}
