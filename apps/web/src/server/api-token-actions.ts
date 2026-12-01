'use server';

import { revalidatePath } from 'next/cache';
import { createApiToken, getApiTokenOwner, revokeApiToken } from '@radiona/db';
import { canAccess, createApiTokenSchema } from '@radiona/shared';
import type { ActionState } from '@/lib/action-state';
import { DEMO_ENABLED } from '@/lib/demo';
import { rateLimit } from '@/lib/rate-limit';
import { getActor } from '@/lib/session';

const SIGNED_OUT = 'You’re signed out. Sign in and try again.';

export interface CreatedTokenState extends ActionState {
  /** The plain token, shown once. */
  token?: string;
}

/** A personal API token for the REST API and MCP. It acts as you. */
export async function createApiTokenAction(formData: FormData): Promise<CreatedTokenState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  if (DEMO_ENABLED) return { error: 'API tokens are turned off in the demo.' };
  if (!canAccess(actor, { type: 'apiToken', orgId: actor.orgId, ownerId: actor.id }, 'write')) {
    return { error: 'Only the team can make API tokens.' };
  }
  if (!rateLimit(`api-token-create:${actor.id}`, 10, 60 * 60_000).ok) {
    return { error: 'That’s a lot of tokens. Try again in an hour.' };
  }
  const expires = formData.get('expiresInDays');
  const parsed = createApiTokenSchema.safeParse({
    name: formData.get('name'),
    scope: formData.get('scope') ?? 'write',
    expiresInDays: expires ? expires : undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const { expiresInDays } = parsed.data;
  const { token } = await createApiToken({
    orgId: actor.orgId,
    userId: actor.id,
    name: parsed.data.name,
    scope: parsed.data.scope,
    expiresAt: expiresInDays ? new Date(Date.now() + expiresInDays * 86_400_000) : null,
  });
  revalidatePath('/settings/account');
  return { ok: true, token };
}

export async function revokeApiTokenAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const owner = await getApiTokenOwner(String(formData.get('tokenId')));
  if (
    !owner ||
    !canAccess(actor, { type: 'apiToken', orgId: owner.orgId, ownerId: owner.userId }, 'delete')
  ) {
    return { error: 'Token not found.' };
  }
  await revokeApiToken(String(formData.get('tokenId')));
  revalidatePath('/settings/account');
  return { ok: true, message: 'Token revoked. Anything using it stops working now.' };
}
