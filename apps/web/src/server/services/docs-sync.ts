import 'server-only';
import {
  archivePage,
  canUserAccessProject,
  createPage,
  deletePageSource,
  getPageById,
  listPageSources,
  updatePageMeta,
  updateProjectRepo,
  upsertPageSource,
  type ProjectRepoRow,
} from '@radiona/db';
import { cachedTree, githubForOrg, GithubError } from '@/lib/github';
import { importDocument, markdownToDocument } from '@/lib/import-document';
import { PageWriteError, replacePageBlocks } from '@/lib/page-content';
import { docFiles, folderTitle, parentFolder, planSync, type SourceRow } from './docs-plan';

/**
 * Mirror a linked repository's markdown into internal pages (build-plan Phase 13).
 * Runs as the person who linked the repo, so their access is re-checked on every
 * sync and every write goes through the same paths as an API call. Content
 * replaces go through the live room, so open editors update.
 */

export interface SyncResult {
  ok: boolean;
  message: string;
  created: number;
  updated: number;
  removed: number;
}

const running = new Set<string>();

function base(path: string): string {
  return path.split('/').pop() ?? path;
}

async function livePage(pageId: string | null | undefined): Promise<string | null> {
  if (!pageId) return null;
  const page = await getPageById(pageId);
  return page && !page.archivedAt ? page.id : null;
}

export async function syncRepoDocs(link: ProjectRepoRow & { orgId: string }): Promise<SyncResult> {
  if (running.has(link.id)) {
    return { ok: true, message: 'A sync is already running.', created: 0, updated: 0, removed: 0 };
  }
  running.add(link.id);
  try {
    const result = await runSync(link);
    await updateProjectRepo(link.id, {
      lastSyncedAt: new Date(),
      lastSyncError: null,
      lastSyncedSha: result.sha,
    });
    return result.summary;
  } catch (error) {
    const message =
      error instanceof GithubError || error instanceof PageWriteError || error instanceof SyncError
        ? error.message
        : 'The sync failed. Try again in a moment.';
    if (!(error instanceof GithubError || error instanceof SyncError)) {
      console.error('[docs-sync] failed:', error);
    }
    await updateProjectRepo(link.id, { lastSyncError: message, lastSyncedAt: new Date() });
    return { ok: false, message, created: 0, updated: 0, removed: 0 };
  } finally {
    running.delete(link.id);
  }
}

class SyncError extends Error {}

async function runSync(
  link: ProjectRepoRow & { orgId: string },
): Promise<{ sha: string; summary: SyncResult }> {
  const userId = link.createdBy;
  if (!userId || !(await canUserAccessProject(userId, link.projectId, 'write'))) {
    throw new SyncError(
      'The person who linked this repository can no longer edit the project. Link it again.',
    );
  }
  const github = await githubForOrg(link.orgId);
  if (!github) throw new SyncError('Add a GitHub token in Settings → GitHub first.');

  const sha = await github.headSha(link.owner, link.repo, link.defaultBranch);
  const files = docFiles(await cachedTree(github, link.owner, link.repo, sha), link.docsPath);

  // The page everything hangs under.
  let rootId = await livePage(link.docsRootPageId);
  if (!rootId) {
    const intro = await markdownToDocument(
      `Mirrored from \`${link.owner}/${link.repo}\` (${link.docsPath || 'whole repository'}). ` +
        'Pages here are replaced on every push; edit the files in the repository.',
    );
    const root = await createPage({
      projectId: link.projectId,
      title: `Docs · ${link.repo}`,
      visibility: 'internal',
      content: intro.content,
      contentText: intro.text,
      createdBy: userId,
    });
    rootId = root.id;
    await updateProjectRepo(link.id, { docsRootPageId: rootId });
  }

  const sources: SourceRow[] = (await listPageSources(link.id)).map((s) => ({
    path: s.path,
    blobSha: s.blobSha,
    pageId: s.pageId,
  }));
  const plan = planSync(files, link.docsPath, sources);
  const pageFor = new Map<string, string>();
  for (const source of sources) {
    const id = await livePage(source.pageId);
    if (id) pageFor.set(source.path, id);
  }
  const parentOf = (path: string): string => {
    const folder = parentFolder(link.docsPath, path);
    return (folder && pageFor.get(folder)) || rootId;
  };

  let created = 0;
  let updated = 0;

  for (const folder of plan.folders) {
    if (pageFor.has(folder)) continue;
    const page = await createPage({
      projectId: link.projectId,
      parentId: parentOf(folder),
      title: folderTitle(folder),
      visibility: 'internal',
      createdBy: userId,
    });
    pageFor.set(folder, page.id);
    await upsertPageSource({
      pageId: page.id,
      projectRepoId: link.id,
      path: folder,
      blobSha: null,
    });
    created += 1;
  }

  // A page whose source row survived but whose page was archived is made again.
  const stale = plan.unchanged.filter((file) => !pageFor.has(file.path));
  for (const file of [...plan.changed, ...stale]) {
    const raw = await github.fileText(link.owner, link.repo, file.path, sha);
    const doc = await importDocument(base(file.path), raw);
    const existing = pageFor.get(file.path);
    if (existing) {
      await replacePageBlocks(existing, userId, doc.content);
      await updatePageMeta(existing, { title: doc.title });
      updated += 1;
    } else {
      const page = await createPage({
        projectId: link.projectId,
        parentId: parentOf(file.path),
        title: doc.title,
        visibility: 'internal',
        content: doc.content,
        contentText: doc.text,
        createdBy: userId,
      });
      pageFor.set(file.path, page.id);
      created += 1;
    }
    const pageId = pageFor.get(file.path);
    if (pageId) {
      await upsertPageSource({
        pageId,
        projectRepoId: link.id,
        path: file.path,
        blobSha: file.sha,
      });
    }
  }

  for (const source of plan.removed) {
    await archivePage(source.pageId);
    await deletePageSource(link.id, source.path);
  }

  const removed = plan.removed.length;
  const parts = [
    created ? `${created} new` : null,
    updated ? `${updated} updated` : null,
    removed ? `${removed} archived` : null,
  ].filter(Boolean);
  return {
    sha,
    summary: {
      ok: true,
      message: parts.length
        ? `Synced ${files.length} documents: ${parts.join(', ')}.`
        : `Up to date: ${files.length} documents.`,
      created,
      updated,
      removed,
    },
  };
}
