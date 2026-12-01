import { after } from 'next/server';
import { apiHandler, readJson, requireWriteScope } from '@/lib/api-auth';
import { listRepos } from '@/server/services/code';
import { linkRepoFor, repoView } from '@/server/services/repo-links';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, ({ actor }) => listRepos(actor, id));
}

/** Link a repository: `{ repo, docsPath?, docsSync? }`. The first docs sync runs afterwards. */
export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  return apiHandler(request, async (caller) => {
    requireWriteScope(caller);
    const body = (await readJson(request)) as Record<string, unknown>;
    const { link, message } = await linkRepoFor(
      caller.actor,
      { docsPath: 'docs', docsSync: true, ...body, projectId: id },
      after,
    );
    return { ...repoView(link), message };
  });
}
