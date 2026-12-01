import { and, asc, eq } from 'drizzle-orm';
import { isUuid } from '@radiona/shared';
import { db } from '../client';
import { clients, orgSettings, pageSources, projectRepos, projects } from '../schema';

export type ProjectRepoRow = typeof projectRepos.$inferSelect;
export type PageSourceRow = typeof pageSources.$inferSelect;

/** The org's GitHub token, still encrypted. Callers decrypt with lib/crypto. */
export async function getGithubCredentials(
  orgId: string,
): Promise<{ token: string | null; login: string | null }> {
  const [row] = await db
    .select({ token: orgSettings.githubToken, login: orgSettings.githubLogin })
    .from(orgSettings)
    .where(eq(orgSettings.orgId, orgId));
  return { token: row?.token ?? null, login: row?.login ?? null };
}

/** `token` must already be ciphertext; null removes it. */
export async function setGithubCredentials(
  orgId: string,
  patch: { githubToken: string | null; githubLogin: string | null },
): Promise<void> {
  await db
    .insert(orgSettings)
    .values({ orgId, ...patch })
    .onConflictDoUpdate({ target: orgSettings.orgId, set: { ...patch, updatedAt: new Date() } });
}

export async function listProjectRepos(projectId: string): Promise<ProjectRepoRow[]> {
  return db
    .select()
    .from(projectRepos)
    .where(eq(projectRepos.projectId, projectId))
    .orderBy(asc(projectRepos.createdAt));
}

/** A linked repo with the org that owns its project, for authorization. */
export async function getProjectRepo(
  id: string,
): Promise<(ProjectRepoRow & { orgId: string }) | undefined> {
  if (!isUuid(id)) return undefined;
  const [row] = await db
    .select({ repo: projectRepos, orgId: clients.orgId })
    .from(projectRepos)
    .innerJoin(projects, eq(projects.id, projectRepos.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(eq(projectRepos.id, id));
  return row ? { ...row.repo, orgId: row.orgId } : undefined;
}

export async function createProjectRepo(input: {
  projectId: string;
  owner: string;
  repo: string;
  defaultBranch: string;
  docsPath: string;
  docsSync: boolean;
  webhookSecret: string;
  createdBy: string;
}): Promise<ProjectRepoRow> {
  const [row] = await db.insert(projectRepos).values(input).returning();
  if (!row) throw new Error('failed to link repository');
  return row;
}

export async function updateProjectRepo(
  id: string,
  patch: Partial<
    Pick<
      ProjectRepoRow,
      | 'docsPath'
      | 'docsSync'
      | 'defaultBranch'
      | 'webhookId'
      | 'docsRootPageId'
      | 'lastSyncedSha'
      | 'lastSyncedAt'
      | 'lastSyncError'
    >
  >,
): Promise<void> {
  await db
    .update(projectRepos)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(projectRepos.id, id));
}

/** Unlinking keeps the pages; they just stop following the repository. */
export async function deleteProjectRepo(id: string): Promise<void> {
  await db.delete(projectRepos).where(eq(projectRepos.id, id));
}

export async function listPageSources(projectRepoId: string): Promise<PageSourceRow[]> {
  return db.select().from(pageSources).where(eq(pageSources.projectRepoId, projectRepoId));
}

export async function upsertPageSource(input: {
  pageId: string;
  projectRepoId: string;
  path: string;
  blobSha: string | null;
}): Promise<void> {
  await db
    .insert(pageSources)
    .values(input)
    .onConflictDoUpdate({
      target: [pageSources.projectRepoId, pageSources.path],
      set: { pageId: input.pageId, blobSha: input.blobSha, updatedAt: new Date() },
    });
}

export async function deletePageSource(projectRepoId: string, path: string): Promise<void> {
  await db
    .delete(pageSources)
    .where(and(eq(pageSources.projectRepoId, projectRepoId), eq(pageSources.path, path)));
}

/** The repo a page mirrors, if any — for the "synced" banner and committing back. */
export async function getPageSource(pageId: string): Promise<
  | {
      path: string;
      blobSha: string | null;
      projectRepoId: string;
      owner: string;
      repo: string;
      defaultBranch: string;
    }
  | undefined
> {
  if (!isUuid(pageId)) return undefined;
  const [row] = await db
    .select({
      path: pageSources.path,
      blobSha: pageSources.blobSha,
      projectRepoId: pageSources.projectRepoId,
      owner: projectRepos.owner,
      repo: projectRepos.repo,
      defaultBranch: projectRepos.defaultBranch,
    })
    .from(pageSources)
    .innerJoin(projectRepos, eq(projectRepos.id, pageSources.projectRepoId))
    .where(eq(pageSources.pageId, pageId));
  return row;
}
