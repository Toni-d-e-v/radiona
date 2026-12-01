import { apiHandler, readJson, requireWriteScope } from '@/lib/api-auth';
import { createClientFor, listClients } from '@/server/services/workspace';

export async function GET(request: Request) {
  return apiHandler(request, ({ actor }) => listClients(actor));
}

export async function POST(request: Request) {
  return apiHandler(request, async (caller) => {
    requireWriteScope(caller);
    return createClientFor(caller.actor, await readJson(request));
  });
}
