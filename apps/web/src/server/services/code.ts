import 'server-only';
import { getMembership, listProjectRepos, type ProjectRepoRow } from '@radiona/db';
import { canAccess, type Actor } from '@radiona/shared';
import { ApiError } from '@/lib/api-auth';
import { cachedTree, GithubError, githubForOrg, languageFor } from '@/lib/github';
import { projectFor } from './access';

/** Reading a project's linked repositories, for MCP. Team only, like the Code tab. */

async function repoFor(
  actor: Actor,
  projectId: string,
  repoName?: string,
): Promise<ProjectRepoRow> {
  const { orgId } = await projectFor(actor, projectId);
  const { role: membership, grants } = await getMembership(projectId, actor.id);
  if (!canAccess(actor, { type: 'projectRepo', orgId, membership, grants }, 'read')) {
    throw new ApiError(404, 'Project not found');
  }
  const repos = await listProjectRepos(projectId);
  const wanted = repoName?.toLowerCase();
  const repo = wanted
    ? repos.find(
        (r) => `${r.owner}/${r.repo}`.toLowerCase() === wanted || r.repo.toLowerCase() === wanted,
      )
    : repos[0];
  if (!repo) {
    throw new ApiError(
      404,
      repos.length
        ? 'No such repository on this project'
        : 'No repository is linked to this project',
    );
  }
  return repo;
}

async function client(actor: Actor) {
  const github = await githubForOrg(actor.orgId);
  if (!github) throw new ApiError(409, 'GitHub isn’t connected');
  return github;
}

function wrap(error: unknown): never {
  if (error instanceof GithubError)
    throw new ApiError(error.status === 404 ? 404 : 502, error.message);
  throw error;
}

export async function listRepos(actor: Actor, projectId: string) {
  await projectFor(actor, projectId);
  const { role: membership, grants } = await getMembership(projectId, actor.id);
  if (!canAccess(actor, { type: 'projectRepo', orgId: actor.orgId, membership, grants }, 'read')) {
    return [];
  }
  return (await listProjectRepos(projectId)).map((r) => ({
    id: r.id,
    repo: `${r.owner}/${r.repo}`,
    defaultBranch: r.defaultBranch,
    docsPath: r.docsPath,
    docsSync: r.docsSync,
  }));
}

export async function listCodeFiles(
  actor: Actor,
  projectId: string,
  { repo: repoName, query }: { repo?: string; query?: string },
): Promise<{ repo: string; commit: string; files: string[]; truncated: boolean }> {
  const repo = await repoFor(actor, projectId, repoName);
  const github = await client(actor);
  try {
    const sha = await github.headSha(repo.owner, repo.repo, repo.defaultBranch);
    const words = (query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const files = (await cachedTree(github, repo.owner, repo.repo, sha))
      .map((entry) => entry.path)
      .filter((path) => words.every((word) => path.toLowerCase().includes(word)));
    return {
      repo: `${repo.owner}/${repo.repo}`,
      commit: sha,
      files: files.slice(0, 500),
      truncated: files.length > 500,
    };
  } catch (error) {
    return wrap(error);
  }
}

export async function readCode(
  actor: Actor,
  projectId: string,
  args: { repo?: string; path: string; startLine?: number; endLine?: number },
): Promise<{
  repo: string;
  commit: string;
  path: string;
  language: string;
  startLine: number;
  endLine: number;
  totalLines: number;
  text: string;
  permalink: string;
}> {
  if (!args.path || args.path.includes('..'))
    throw new ApiError(400, 'path: give a file path in the repository');
  const repo = await repoFor(actor, projectId, args.repo);
  const github = await client(actor);
  try {
    const sha = await github.headSha(repo.owner, repo.repo, repo.defaultBranch);
    const lines = (await github.fileText(repo.owner, repo.repo, args.path, sha))
      .replace(/\r\n/g, '\n')
      .split('\n');
    const total = lines.length;
    const start = Math.max(1, Math.min(args.startLine ?? 1, total));
    const end = Math.max(
      start,
      Math.min(args.endLine ?? Math.min(total, start + 399), total, start + 1999),
    );
    const full = `${repo.owner}/${repo.repo}`;
    return {
      repo: full,
      commit: sha,
      path: args.path,
      language: languageFor(args.path),
      startLine: start,
      endLine: end,
      totalLines: total,
      text: lines.slice(start - 1, end).join('\n'),
      permalink: `https://github.com/${full}/blob/${sha}/${args.path.split('/').map(encodeURIComponent).join('/')}#L${start}-L${end}`,
    };
  } catch (error) {
    return wrap(error);
  }
}
