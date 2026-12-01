import 'server-only';
import { getGithubCredentials, listProjectRepos, type ProjectRepoRow } from '@radiona/db';
import { decryptSecret } from '@/lib/crypto';

/** Read-side helpers for server components. Not server actions: never callable from a client. */

export async function githubConnection(
  orgId: string,
): Promise<{ connected: boolean; login: string | null }> {
  const { token, login } = await getGithubCredentials(orgId);
  return { connected: Boolean(token), login };
}

export interface RepoForEditor {
  id: string;
  fullName: string;
}

/** The repositories a page's editor may pick code from. Callers check access first. */
export async function reposForEditor(projectId: string): Promise<RepoForEditor[]> {
  const repos = await listProjectRepos(projectId);
  return repos.map((repo) => ({ id: repo.id, fullName: `${repo.owner}/${repo.repo}` }));
}

/** The webhook secret for manual setup. Callers must have checked repo write access. */
export function webhookSecretOf(link: ProjectRepoRow): string | null {
  return decryptSecret(link.webhookSecret);
}
