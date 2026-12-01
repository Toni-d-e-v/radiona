import { apiHandler } from '@/lib/api-auth';

/** Who this token acts as: a quick way to check a token works. */
export async function GET(request: Request) {
  return apiHandler(request, async ({ actor, scope }) => ({
    userId: actor.id,
    orgRole: actor.orgRole,
    scope,
  }));
}
