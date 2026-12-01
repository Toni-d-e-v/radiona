import { apiHandler, readJson, requireWriteScope } from '@/lib/api-auth';
import { createPageFor, listPages } from '@/server/services/pages';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, ({ actor }) => listPages(actor, id));
}

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, async (caller) => {
    requireWriteScope(caller);
    return createPageFor(caller.actor, id, await readJson(request));
  });
}
