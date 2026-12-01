import { apiHandler, readJson, requireWriteScope } from '@/lib/api-auth';
import { createProjectFor, listProjects } from '@/server/services/workspace';

export async function GET(request: Request) {
  return apiHandler(request, ({ actor }) => listProjects(actor));
}

export async function POST(request: Request) {
  return apiHandler(request, async (caller) => {
    requireWriteScope(caller);
    return createProjectFor(caller.actor, await readJson(request));
  });
}
