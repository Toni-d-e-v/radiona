import { SignJWT, jwtVerify } from 'jose';

/**
 * Server-to-server request from the web app to the collab server: "replace this
 * page's document with these blocks, on behalf of this user". Signed with
 * COLLAB_SECRET, valid for one minute, and bound to the exact request body by its
 * SHA-256, so a captured token can't carry different content. A separate audience
 * keeps it from ever being accepted as a websocket collab token, and vice versa.
 */
export interface InternalWriteClaims {
  pageId: string;
  userId: string;
  bodySha256: string;
}

const AUDIENCE = 'radiona-collab-internal';

function secretKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signInternalWrite(
  claims: InternalWriteClaims,
  secret: string,
): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('60s')
    .sign(secretKey(secret));
}

export async function verifyInternalWrite(
  token: string,
  secret: string,
): Promise<InternalWriteClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret), { audience: AUDIENCE });
    const { pageId, userId, bodySha256 } = payload;
    if (
      typeof pageId === 'string' &&
      typeof userId === 'string' &&
      typeof bodySha256 === 'string'
    ) {
      return { pageId, userId, bodySha256 };
    }
    return null;
  } catch {
    return null;
  }
}
