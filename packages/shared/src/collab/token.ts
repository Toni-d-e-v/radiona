import { SignJWT, jwtVerify } from 'jose';

/**
 * Short-lived collab token. The web app mints one only after verifying page
 * write access; the collab server verifies signature + expiry, then re-checks
 * access against the DB. Server-only (exposed via `@radiona/shared/collab`).
 */
export interface CollabTokenClaims {
  pageId: string;
  userId: string;
}

function secretKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signCollabToken(
  claims: CollabTokenClaims,
  secret: string,
  ttlSeconds = 60 * 60,
): Promise<string> {
  return new SignJWT({ pageId: claims.pageId, userId: claims.userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(secretKey(secret));
}

export async function verifyCollabToken(
  token: string,
  secret: string,
): Promise<CollabTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret));
    if (typeof payload.pageId === 'string' && typeof payload.userId === 'string') {
      return { pageId: payload.pageId, userId: payload.userId };
    }
    return null;
  } catch {
    return null;
  }
}
