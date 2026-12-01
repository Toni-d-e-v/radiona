import { apiHandler, readJson, requireWriteScope } from '@/lib/api-auth';
import { readPage, updatePageFor } from '@/server/services/pages';

type Context = { params: Promise<{ id: string }> };

/** A page as markdown. */
export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, ({ actor }) => readPage(actor, id));
}

/** Replace the title and/or the whole content (markdown). Open editors update live. */
export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, async (caller) => {
    requireWriteScope(caller);
    return updatePageFor(caller.actor, id, await readJson(request));
  });
}
