import 'server-only';
import { randomBytes } from 'node:crypto';
import {
  createProjectRepo,
  getMembership,
  getProjectOrg,
  getProjectRepo,
  listProjectRepos,
  recordActivity,
  updateProjectRepo,
  type ProjectRepoRow,
} from '@radiona/db';
import { canAccess, linkRepoSchema, type Actor } from '@radiona/shared';
import { ApiError } from '@/lib/api-auth';
import { encryptSecret } from '@/lib/crypto';
import { GithubError, githubForOrg, parseRepoInput } from '@/lib/github';
import { appUrl } from '@/lib/urls';
import { isSafeDocsPath, normalizeDocsPath } from './docs-plan';
import { syncRepoDocs, type SyncResult } from './docs-sync';
import { parseInput } from './parse';

/**
 * Linking repositories and syncing their docs, shared by the Code tab's actions,
 * the REST API and MCP. Changing links needs write access to the project.
 */

export async function requireRepoWrite(actor: Actor, projectId: string): Promise<void> {
  const org = await getProjectOrg(projectId);
  if (!org || org.orgId !== actor.orgId) throw new ApiError(404, 'Project not found');
  const { role: membership, grants } = await getMembership(projectId, actor.id);
  const resource = { type: 'projectRepo' as const, orgId: org.orgId, membership, grants };
  if (!canAccess(actor, resource, 'read')) throw new ApiError(404, 'Project not found');
  if (!canAccess(actor, resource, 'write')) {
    throw new ApiError(403, 'You can’t change this project’s repositories');
  }
}

export interface LinkResult {
  link: ProjectRepoRow;
  message: string;
}

/**
 * Link a repository. The first docs sync is handed to `schedule` (the caller
 * runs it after responding), since a large docs folder takes a while.
 */
export async function linkRepoFor(
  actor: Actor,
  input: unknown,
  schedule: (task: () => Promise<void>) => void,
): Promise<LinkResult> {
  const data = parseInput(linkRepoSchema, input);
  await requireRepoWrite(actor, data.projectId);

  const name = parseRepoInput(data.repo);
  if (!name) throw new ApiError(400, 'Enter a repository like owner/name or its GitHub link.');
  const docsPath = normalizeDocsPath(data.docsPath);
  if (!isSafeDocsPath(docsPath)) throw new ApiError(400, 'That docs folder isn’t a valid path.');

  const github = await githubForOrg(actor.orgId);
  if (!github)
    throw new ApiError(409, 'Ask the owner to connect GitHub in Settings → GitHub first.');
  const existing = await listProjectRepos(data.projectId);
  if (
    existing.some(
      (r) =>
        r.owner.toLowerCase() === name.owner.toLowerCase() &&
        r.repo.toLowerCase() === name.repo.toLowerCase(),
    )
  ) {
    throw new ApiError(409, 'That repository is already linked here.');
  }

  let defaultBranch: string;
  try {
    ({ defaultBranch } = await github.repo(name.owner, name.repo));
  } catch (error) {
    throw new ApiError(
      error instanceof GithubError && error.status === 404 ? 404 : 502,
      error instanceof GithubError ? error.message : 'GitHub didn’t answer.',
    );
  }

  const secret = randomBytes(32).toString('hex');
  const link = await createProjectRepo({
    projectId: data.projectId,
    owner: name.owner,
    repo: name.repo,
    defaultBranch,
    docsPath,
    docsSync: data.docsSync,
    webhookSecret: encryptSecret(secret),
    createdBy: actor.id,
  });

  // Set the push webhook up ourselves when we can; otherwise the Code tab shows how.
  let webhookNote = '';
  const hookUrl = `${appUrl()}/api/webhooks/github/${link.id}`;
  if (hookUrl.startsWith('https://')) {
    try {
      const webhookId = await github.createPushWebhook(name.owner, name.repo, hookUrl, secret);
      await updateProjectRepo(link.id, { webhookId });
    } catch {
      webhookNote = ' Add the push webhook by hand (see the Code tab).';
    }
  }

  await recordActivity({
    orgId: actor.orgId,
    projectId: link.projectId,
    actorId: actor.id,
    action: 'linked',
    entityType: 'repository',
    entityId: link.id,
  });
  if (link.docsSync) {
    schedule(async () => {
      const fresh = await getProjectRepo(link.id);
      if (fresh) await syncRepoDocs(fresh);
    });
  }
  return {
    link,
    message: `Linked ${name.owner}/${name.repo}.${link.docsSync ? ' Docs are syncing.' : ''}${webhookNote}`,
  };
}

/** Sync a linked repository's docs now, and wait for it. */
export async function syncRepoFor(actor: Actor, repoId: string): Promise<SyncResult> {
  const link = await getProjectRepo(repoId);
  if (!link || link.orgId !== actor.orgId) throw new ApiError(404, 'Repository not found');
  await requireRepoWrite(actor, link.projectId);
  if (!link.docsSync) throw new ApiError(409, 'Docs sync is off for this repository');
  return syncRepoDocs(link);
}

export function repoView(link: ProjectRepoRow) {
  return {
    id: link.id,
    repo: `${link.owner}/${link.repo}`,
    defaultBranch: link.defaultBranch,
    docsPath: link.docsPath,
    docsSync: link.docsSync,
    webhook: Boolean(link.webhookId),
    docsRootPageId: link.docsRootPageId,
    lastSyncedAt: link.lastSyncedAt?.toISOString() ?? null,
    lastSyncError: link.lastSyncError,
  };
}
