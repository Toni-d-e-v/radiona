import { apiHandler, requireWriteScope } from '@/lib/api-auth';
import { syncRepoFor } from '@/server/services/repo-links';

type Context = { params: Promise<{ id: string }> };

/** Sync a linked repository's docs now; answers when it's done. */
export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, async (caller) => {
    requireWriteScope(caller);
    return syncRepoFor(caller.actor, id);
  });
}
