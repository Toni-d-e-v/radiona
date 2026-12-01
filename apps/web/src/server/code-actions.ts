'use server';

import { canUserAccessPage, getMembership, getPageAuthContext, getProjectRepo } from '@radiona/db';
import { canAccess, repoFileRequestSchema } from '@radiona/shared';
import { cachedTree, GithubError, githubForOrg, languageFor } from '@/lib/github';
import { rateLimit } from '@/lib/rate-limit';
import { getActor } from '@/lib/session';

/**
 * What the editor's code picker and `#` tags read from a linked repository. The
 * caller must be able to edit the page, and the repository must be linked to the
 * page's own project — a page can never reach another project's code.
 */

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const MAX_PATHS = 5000;
const MAX_LINES = 4000;

async function authorize(pageId: string, repoId: string) {
  const actor = await getActor();
  if (!actor) return { ok: false as const, error: 'You’re signed out.' };
  if (!rateLimit(`code-picker:${actor.id}`, 120, 60_000).ok) {
    return { ok: false as const, error: 'Slow down a little and try again.' };
  }
  const [page, link] = await Promise.all([getPageAuthContext(pageId), getProjectRepo(repoId)]);
  if (!page || !link || link.projectId !== page.projectId || link.orgId !== actor.orgId) {
    return { ok: false as const, error: 'Repository not found.' };
  }
  if (!(await canUserAccessPage(actor.id, pageId, 'write'))) {
    return { ok: false as const, error: 'You can’t edit this page.' };
  }
  const { role: membership, grants } = await getMembership(link.projectId, actor.id);
  if (!canAccess(actor, { type: 'projectRepo', orgId: link.orgId, membership, grants }, 'read')) {
    return { ok: false as const, error: 'Repository not found.' };
  }
  const github = await githubForOrg(actor.orgId);
  if (!github) return { ok: false as const, error: 'GitHub isn’t connected.' };
  return { ok: true as const, link, github };
}

function failure(error: unknown): { ok: false; error: string } {
  if (error instanceof GithubError) return { ok: false, error: error.message };
  console.error('[code-actions]', error);
  return { ok: false, error: 'GitHub didn’t answer. Try again.' };
}

/** Every file path at the default branch's head, and that commit. */
export async function listRepoFilesAction(
  pageId: string,
  repoId: string,
): Promise<Result<{ sha: string; repo: string; paths: string[] }>> {
  const auth = await authorize(pageId, repoId);
  if (!auth.ok) return auth;
  const { link, github } = auth;
  try {
    const sha = await github.headSha(link.owner, link.repo, link.defaultBranch);
    const tree = await cachedTree(github, link.owner, link.repo, sha);
    return {
      ok: true,
      data: {
        sha,
        repo: `${link.owner}/${link.repo}`,
        paths: tree.map((entry) => entry.path).slice(0, MAX_PATHS),
      },
    };
  } catch (error) {
    return failure(error);
  }
}

/** A file's lines at a commit (the head when `sha` is empty), for picking a range. */
export async function readRepoFileAction(input: {
  pageId: string;
  repoId: string;
  path: string;
  sha?: string;
}): Promise<Result<{ sha: string; lines: string[]; language: string; truncated: boolean }>> {
  const parsed = repoFileRequestSchema.safeParse(input);
  if (!parsed.success || (input.sha && !/^[0-9a-f]{40}$/.test(input.sha))) {
    return { ok: false, error: 'That file reference isn’t valid.' };
  }
  const auth = await authorize(parsed.data.pageId, parsed.data.repoId);
  if (!auth.ok) return auth;
  const { link, github } = auth;
  try {
    const sha = input.sha || (await github.headSha(link.owner, link.repo, link.defaultBranch));
    const text = await github.fileText(link.owner, link.repo, parsed.data.path, sha);
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    if (lines.at(-1) === '') lines.pop();
    return {
      ok: true,
      data: {
        sha,
        lines: lines.slice(0, MAX_LINES),
        language: languageFor(parsed.data.path),
        truncated: lines.length > MAX_LINES,
      },
    };
  } catch (error) {
    return failure(error);
  }
}
