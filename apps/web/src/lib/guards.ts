import 'server-only';
import { redirect } from 'next/navigation';
import type { Actor } from '@radiona/shared';
import { getActor } from './session';

/** Require any authenticated user, else send to login. */
export async function requireActorOrLogin(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect('/login');
  return actor;
}

/** Require a staff user. Client guests are routed to their portal. */
export async function requireStaff(): Promise<Actor> {
  const actor = await requireActorOrLogin();
  if (actor.kind !== 'staff') redirect('/portal');
  return actor;
}

/** Require a client-kind user for the portal. Staff are routed to the app. */
export async function requireClient(): Promise<Actor> {
  const actor = await requireActorOrLogin();
  if (actor.kind !== 'client') redirect('/dashboard');
  return actor;
}

export function isOwnerAdmin(actor: Actor): boolean {
  return actor.orgRole === 'owner' || actor.orgRole === 'admin';
}
