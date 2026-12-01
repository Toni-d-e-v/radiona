import 'server-only';
import {
  canUserAccessPage,
  getPageById,
  getPageSource,
  recordActivity,
  getPageAuthContext,
  upsertPageSource,
} from '@radiona/db';
import type { Actor } from '@radiona/shared';
import { ApiError } from '@/lib/api-auth';
import { GithubError, githubForOrg } from '@/lib/github';
import { requireRepoWrite } from './repo-links';

/**
 * Committing a synced page back to its file on GitHub (build-plan Phase 13). By
 * default the commit replaces exactly the version radiona last synced; if the
 * file moved on since, GitHub refuses and the person decides whether to
 * overwrite. After a commit the page source records the new blob, so the push
 * webhook that follows sees nothing to re-import.
 */

export const MAX_COMMIT_BYTES = 1024 * 1024;

export interface CommitResult {
  commitUrl: string;
  path: string;
}

/** What goes into the file: the title as its heading, as the sync reads it back. */
export function fileContents(title: string, markdown: string): string {
  const body = markdown.replace(/\r\n/g, '\n').trim();
  return `# ${title.trim() || 'Untitled'}\n\n${body}\n`;
}

export async function commitPageToGithub(
  actor: Actor,
  pageId: string,
  input: { markdown: unknown; message: unknown; overwrite: unknown },
): Promise<CommitResult> {
  if (typeof input.markdown !== 'string' || Buffer.byteLength(input.markdown) > MAX_COMMIT_BYTES) {
    throw new ApiError(400, 'The document is too large to commit.');
  }
  const message =
    typeof input.message === 'string' && input.message.trim()
      ? input.message.trim().slice(0, 300)
      : null;

  const [page, source, ctx] = await Promise.all([
    getPageById(pageId),
    getPageSource(pageId),
    getPageAuthContext(pageId),
  ]);
  if (!page || !ctx || ctx.orgId !== actor.orgId || page.archivedAt) {
    throw new ApiError(404, 'Page not found');
  }
  if (!(await canUserAccessPage(actor.id, pageId, 'write'))) {
    throw new ApiError(403, 'You can’t edit this page');
  }
  if (!source || source.path.endsWith('/')) {
    throw new ApiError(409, 'This page isn’t a file in a linked repository.');
  }
  await requireRepoWrite(actor, ctx.projectId);

  const github = await githubForOrg(actor.orgId);
  if (!github) throw new ApiError(409, 'GitHub isn’t connected.');
  const { owner, repo, defaultBranch, path } = source;

  try {
    const current = await github.fileSha(owner, repo, path, defaultBranch);
    const replacing = input.overwrite === true ? current : source.blobSha;
    if (input.overwrite !== true && current !== source.blobSha) {
      throw new ApiError(
        409,
        'The file changed on GitHub since the last sync. Sync first, or overwrite it.',
      );
    }
    const result = await github.putFile(owner, repo, path, {
      content: fileContents(page.title, input.markdown),
      message: message ?? `Update ${path} from radiona`,
      branch: defaultBranch,
      sha: replacing,
    });
    await upsertPageSource({
      pageId,
      projectRepoId: source.projectRepoId,
      path,
      blobSha: result.blobSha,
    });
    await recordActivity({
      orgId: ctx.orgId,
      projectId: ctx.projectId,
      actorId: actor.id,
      action: 'committed',
      entityType: 'page',
      entityId: pageId,
      metadata: { commit: result.commitSha, path },
    });
    return { commitUrl: result.commitUrl, path };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof GithubError) {
      throw new ApiError(
        error.status === 409 ? 409 : error.status === 403 ? 403 : 502,
        error.status === 403
          ? 'The GitHub token can’t write to this repository (it needs Contents: read and write).'
          : error.message,
      );
    }
    throw error;
  }
}
