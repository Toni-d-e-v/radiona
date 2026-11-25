import type { DefaultSession } from 'next-auth';
import type { OrgRole, UserKind } from '@radiona/shared';

/**
 * Augment Auth.js types so the session/JWT carry the org identity our
 * authorization needs (org id, user kind, org role). Populated in auth.ts.
 */
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      orgId: string;
      kind: UserKind;
      orgRole: OrgRole | null;
      sessionVersion: number;
    } & DefaultSession['user'];
  }

  interface User {
    orgId: string;
    kind: UserKind;
    orgRole: OrgRole | null;
    sessionVersion: number;
  }
}
