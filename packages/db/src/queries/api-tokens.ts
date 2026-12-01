import { createHash, randomBytes } from 'node:crypto';
import { API_TOKEN_PREFIX, type Actor, type ApiTokenScope, isUuid } from '@radiona/shared';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../client';
import { apiTokens, users } from '../schema';

export type ApiTokenRow = typeof apiTokens.$inferSelect;

/** What a listing shows: never the hash. */
export type ApiTokenListItem = Pick<
  ApiTokenRow,
  'id' | 'name' | 'prefix' | 'scope' | 'lastUsedAt' | 'expiresAt' | 'createdAt'
>;

export function hashApiToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Mint a token. The plain value is returned once and never stored. */
export async function createApiToken(input: {
  orgId: string;
  userId: string;
  name: string;
  scope: ApiTokenScope;
  expiresAt: Date | null;
}): Promise<{ token: string; row: ApiTokenListItem }> {
  const token = `${API_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
  const [row] = await db
    .insert(apiTokens)
    .values({
      orgId: input.orgId,
      userId: input.userId,
      name: input.name,
      scope: input.scope,
      expiresAt: input.expiresAt,
      tokenHash: hashApiToken(token),
      prefix: token.slice(0, API_TOKEN_PREFIX.length + 6),
    })
    .returning();
  if (!row) throw new Error('Token was not created');
  return { token, row };
}

export async function listApiTokensForUser(userId: string): Promise<ApiTokenListItem[]> {
  return db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      prefix: apiTokens.prefix,
      scope: apiTokens.scope,
      lastUsedAt: apiTokens.lastUsedAt,
      expiresAt: apiTokens.expiresAt,
      createdAt: apiTokens.createdAt,
    })
    .from(apiTokens)
    .where(and(eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt)))
    .orderBy(desc(apiTokens.createdAt));
}

export async function getApiTokenOwner(
  id: string,
): Promise<{ orgId: string; userId: string } | undefined> {
  if (!isUuid(id)) return undefined;
  const [row] = await db
    .select({ orgId: apiTokens.orgId, userId: apiTokens.userId })
    .from(apiTokens)
    .where(and(eq(apiTokens.id, id), isNull(apiTokens.revokedAt)));
  return row;
}

export async function revokeApiToken(id: string): Promise<void> {
  await db
    .update(apiTokens)
    .set({ revokedAt: new Date(), updatedAt: new Date() })
    .where(eq(apiTokens.id, id));
}

/**
 * The actor behind a presented token, or null when it is unknown, revoked or
 * expired. Role and kind come from the user row now, not from when the token
 * was made, so a demotion takes effect on the next request.
 */
export async function resolveApiToken(
  token: string,
): Promise<{ actor: Actor; scope: ApiTokenScope; tokenId: string } | null> {
  if (!token.startsWith(API_TOKEN_PREFIX)) return null;
  const [row] = await db
    .select({
      tokenId: apiTokens.id,
      scope: apiTokens.scope,
      expiresAt: apiTokens.expiresAt,
      revokedAt: apiTokens.revokedAt,
      lastUsedAt: apiTokens.lastUsedAt,
      userId: users.id,
      orgId: users.orgId,
      kind: users.kind,
      orgRole: users.orgRole,
    })
    .from(apiTokens)
    .innerJoin(users, eq(users.id, apiTokens.userId))
    .where(eq(apiTokens.tokenHash, hashApiToken(token)));
  if (!row || row.revokedAt) return null;
  if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) return null;
  // Tokens are for staff; a user moved to client keeps nothing from them.
  if (row.kind !== 'staff') return null;

  // Last-used is advisory; write it at most once a minute.
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    await db.update(apiTokens).set({ lastUsedAt: new Date() }).where(eq(apiTokens.id, row.tokenId));
  }
  return {
    tokenId: row.tokenId,
    scope: row.scope,
    actor: { id: row.userId, orgId: row.orgId, kind: row.kind, orgRole: row.orgRole },
  };
}
