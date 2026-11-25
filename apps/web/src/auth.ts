import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { getUserByEmail, touchLastLogin } from '@radiona/db';
import { verifyPassword } from '@radiona/shared/auth';
import { loginSchema } from '@radiona/shared';
import type { OrgRole, UserKind } from '@radiona/shared';

/** Narrow untyped JWT claims back to our domain types (no unchecked casts). */
function toKind(value: unknown): UserKind {
  return value === 'client' ? 'client' : 'staff';
}
function toOrgRole(value: unknown): OrgRole | null {
  return value === 'owner' || value === 'admin' || value === 'member' ? value : null;
}
function toStr(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * Auth.js (credentials provider). Credentials auth requires the JWT session
 * strategy, so the session is a signed JWT rather than a DB row — the Drizzle
 * adapter tables (accounts/sessions/verification_tokens) remain in the schema
 * (build-plan §4) but are not the active session store. See PHASE notes.
 *
 * The token identifies the user; it is NOT the authority on their role. `getActor`
 * re-reads the user on every request, so removal, demotion and password changes
 * take effect immediately instead of when the JWT expires.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: 'jwt' },
  pages: { signIn: '/login' },
  trustHost: true,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      authorize: async (raw) => {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;

        const user = await getUserByEmail(parsed.data.email);
        if (!user || !user.passwordHash) return null;

        const ok = await verifyPassword(parsed.data.password, user.passwordHash);
        if (!ok) return null;

        await touchLastLogin(user.id);
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          orgId: user.orgId,
          kind: user.kind,
          orgRole: user.orgRole,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.orgId = user.orgId;
        token.kind = user.kind;
        token.orgRole = user.orgRole;
        token.sessionVersion = user.sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = toStr(token.id);
      session.user.orgId = toStr(token.orgId);
      session.user.kind = toKind(token.kind);
      session.user.orgRole = toOrgRole(token.orgRole);
      session.user.sessionVersion =
        typeof token.sessionVersion === 'number' ? token.sessionVersion : 0;
      return session;
    },
  },
});
