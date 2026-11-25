import bcrypt from 'bcryptjs';

/**
 * Password hashing for credentials auth. Server-only — exposed via the
 * `@radiona/shared/auth` entry (never the root barrel) so bcrypt never lands in
 * a client bundle. Used by both the seed and the Auth.js credentials provider.
 */
const SALT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
