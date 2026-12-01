import { apiHandler, readJson, requireWriteScope } from '@/lib/api-auth';
import { updateTaskFor } from '@/server/services/tasks';

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, async (caller) => {
    requireWriteScope(caller);
    return updateTaskFor(caller.actor, id, await readJson(request));
  });
}
