import { eq, lt } from 'drizzle-orm';
import { db } from '../client';
import { verificationTokens } from '../schema';

/**
 * Password-reset tokens, stored in the Auth.js `verification_tokens` table
 * keyed by email `identifier`. Tokens are single-use: consuming deletes the row.
 */
export async function createResetToken(email: string, token: string, expires: Date): Promise<void> {
  // Clear any prior tokens for this email so only the latest link works.
  await db.delete(verificationTokens).where(eq(verificationTokens.identifier, email));
  await db.insert(verificationTokens).values({ identifier: email, token, expires });
}

/**
 * Atomically consume a reset token. Returns the email it belonged to, or null
 * if the token is unknown or expired. Deletes the row on success.
 */
export async function consumeResetToken(token: string): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(verificationTokens)
      .where(eq(verificationTokens.token, token))
      .returning();
    if (!row) return null;
    if (row.expires.getTime() < Date.now()) return null;
    return row.identifier;
  });
}

/** Housekeeping: drop expired tokens. */
export async function purgeExpiredTokens(): Promise<void> {
  await db.delete(verificationTokens).where(lt(verificationTokens.expires, new Date()));
}
