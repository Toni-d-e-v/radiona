import { apiHandler, readJson, requireWriteScope } from '@/lib/api-auth';
import { createTaskFor, listTasks } from '@/server/services/tasks';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, ({ actor }) => listTasks(actor, id));
}

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, async (caller) => {
    requireWriteScope(caller);
    return createTaskFor(caller.actor, id, await readJson(request));
  });
}
