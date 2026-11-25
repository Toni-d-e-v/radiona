import 'server-only';
import { auth } from '@/auth';
import type { Actor } from '@radiona/shared';

/**
 * The current actor for authorization, or null if unauthenticated. This is the
 * `Actor` every server-side `canAccess` call is built from.
 */
export async function getActor(): Promise<Actor | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return {
    id: session.user.id,
    orgId: session.user.orgId,
    kind: session.user.kind,
    orgRole: session.user.orgRole,
  };
}

/** Like getActor but throws if unauthenticated — for routes that require a session. */
export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw new Error('Unauthenticated');
  return actor;
}
