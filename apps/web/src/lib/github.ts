import 'server-only';
import { getGithubCredentials } from '@radiona/db';
import { decryptSecret } from './crypto';

/**
 * A small GitHub REST client: only the calls radiona needs, through plain fetch.
 * Reads use the org's token (Settings → GitHub). `GITHUB_API_URL` lets tests and
 * GitHub Enterprise point it elsewhere.
 */

export class GithubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function apiBase(): string {
  return (process.env.GITHUB_API_URL ?? 'https://api.github.com').replace(/\/$/, '');
}

const REPO_PART = /^[\w.-]{1,100}$/;

export function isRepoName(owner: string, repo: string): boolean {
  return REPO_PART.test(owner) && REPO_PART.test(repo) && owner !== '..' && repo !== '..';
}

/** "owner/repo", a github.com URL, or "git@github.com:owner/repo.git". */
export function parseRepoInput(input: string): { owner: string; repo: string } | null {
  const cleaned = input
    .trim()
    .replace(/^git@github\.com:/, '')
    .replace(/^https?:\/\/(www\.)?github\.com\//, '')
    .replace(/\.git$/, '')
    .replace(/\/+$/, '');
  const [owner, repo, ...rest] = cleaned.split('/');
  if (!owner || !repo || rest.length > 0 || !isRepoName(owner, repo)) return null;
  return { owner, repo };
}

export class GithubClient {
  constructor(private readonly token: string) {}

  private async request(
    path: string,
    init: RequestInit = {},
    accept = 'application/vnd.github+json',
  ) {
    let response: Response;
    try {
      response = await fetch(`${apiBase()}${path}`, {
        ...init,
        headers: {
          Accept: accept,
          Authorization: `Bearer ${this.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'radiona',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
        signal: AbortSignal.timeout(20_000),
        cache: 'no-store',
      });
    } catch {
      throw new GithubError('GitHub didn’t answer. Try again in a moment.', 503);
    }
    if (!response.ok) {
      const messages: Record<number, string> = {
        401: 'GitHub rejected the token. Check it in Settings → GitHub.',
        403: 'The GitHub token isn’t allowed to do that.',
        404: 'GitHub can’t find that, or the token can’t see it.',
        409: 'The file changed on GitHub in the meantime.',
        422: 'GitHub didn’t accept the change.',
      };
      throw new GithubError(
        messages[response.status] ?? `GitHub answered ${response.status}.`,
        response.status,
      );
    }
    return response;
  }

  private async json<T>(path: string, init?: RequestInit): Promise<T> {
    return (await (await this.request(path, init)).json()) as T;
  }

  async viewer(): Promise<{ login: string }> {
    return this.json('/user');
  }

  async repo(owner: string, repo: string): Promise<{ defaultBranch: string; private: boolean }> {
    const data = await this.json<{ default_branch: string; private: boolean }>(
      `/repos/${owner}/${repo}`,
    );
    return { defaultBranch: data.default_branch, private: data.private };
  }

  /** The commit a branch points at now. */
  async headSha(owner: string, repo: string, branch: string): Promise<string> {
    const data = await this.json<{ object: { sha: string } }>(
      `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`,
    );
    return data.object.sha;
  }

  /** Every file at a commit, with its blob sha. */
  async tree(owner: string, repo: string, sha: string): Promise<TreeEntry[]> {
    const data = await this.json<{
      tree: { path: string; type: string; sha: string; size?: number }[];
      truncated: boolean;
    }>(`/repos/${owner}/${repo}/git/trees/${sha}?recursive=1`);
    return data.tree
      .filter((entry) => entry.type === 'blob')
      .map((entry) => ({ path: entry.path, sha: entry.sha, size: entry.size ?? 0 }));
  }

  /** A file's text at a commit. Binary or huge files are refused. */
  async fileText(owner: string, repo: string, path: string, ref: string): Promise<string> {
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    const response = await this.request(
      `/repos/${owner}/${repo}/contents/${encoded}?ref=${encodeURIComponent(ref)}`,
      {},
      'application/vnd.github.raw+json',
    );
    const length = Number(response.headers.get('content-length') ?? '0');
    if (length > MAX_FILE_BYTES) throw new GithubError('That file is too large to show.', 413);
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_FILE_BYTES)
      throw new GithubError('That file is too large to show.', 413);
    if (buffer.includes(0)) throw new GithubError('That file isn’t text.', 415);
    return buffer.toString('utf8');
  }

  /** A file's blob sha on a branch, or null when it doesn't exist there. */
  async fileSha(owner: string, repo: string, path: string, branch: string): Promise<string | null> {
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    try {
      const data = await this.json<{ sha: string }>(
        `/repos/${owner}/${repo}/contents/${encoded}?ref=${encodeURIComponent(branch)}`,
      );
      return data.sha;
    } catch (error) {
      if (error instanceof GithubError && error.status === 404) return null;
      throw error;
    }
  }

  /**
   * Write a file in one commit. `sha` is the blob being replaced: GitHub refuses
   * (409) when the file has moved on since, so nobody's push is silently lost.
   */
  async putFile(
    owner: string,
    repo: string,
    path: string,
    input: { content: string; message: string; branch: string; sha: string | null },
  ): Promise<{ blobSha: string; commitSha: string; commitUrl: string }> {
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    const data = await this.json<{
      content: { sha: string };
      commit: { sha: string; html_url: string };
    }>(`/repos/${owner}/${repo}/contents/${encoded}`, {
      method: 'PUT',
      body: JSON.stringify({
        message: input.message,
        content: Buffer.from(input.content, 'utf8').toString('base64'),
        branch: input.branch,
        ...(input.sha ? { sha: input.sha } : {}),
      }),
    });
    return {
      blobSha: data.content.sha,
      commitSha: data.commit.sha,
      commitUrl: data.commit.html_url,
    };
  }

  /** A push webhook pointing at radiona. Needs the token's webhook permission. */
  async createPushWebhook(
    owner: string,
    repo: string,
    url: string,
    secret: string,
  ): Promise<string> {
    const data = await this.json<{ id: number }>(`/repos/${owner}/${repo}/hooks`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'web',
        active: true,
        events: ['push'],
        config: { url, content_type: 'json', secret, insecure_ssl: '0' },
      }),
    });
    return String(data.id);
  }

  async deleteWebhook(owner: string, repo: string, id: string): Promise<void> {
    await this.request(`/repos/${owner}/${repo}/hooks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }
}

export interface TreeEntry {
  path: string;
  sha: string;
  size: number;
}

export const MAX_FILE_BYTES = 1024 * 1024;

/** The org's client, or null when no token is set. */
export async function githubForOrg(orgId: string): Promise<GithubClient | null> {
  const { token } = await getGithubCredentials(orgId);
  const plain = token ? decryptSecret(token) : null;
  return plain ? new GithubClient(plain) : null;
}

/** Trees change only with new commits, so a short cache keeps pickers fast. */
const treeCache = new Map<string, { at: number; entries: TreeEntry[] }>();

export async function cachedTree(
  client: GithubClient,
  owner: string,
  repo: string,
  sha: string,
): Promise<TreeEntry[]> {
  const key = `${owner}/${repo}@${sha}`;
  const hit = treeCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.entries;
  const entries = await client.tree(owner, repo, sha);
  if (treeCache.size > 200) treeCache.clear();
  treeCache.set(key, { at: Date.now(), entries });
  return entries;
}

/** A guess at the highlighting language from the file name. */
export function languageFor(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'tsx',
    js: 'javascript',
    jsx: 'jsx',
    mjs: 'javascript',
    cjs: 'javascript',
    json: 'json',
    md: 'markdown',
    py: 'python',
    php: 'php',
    rb: 'ruby',
    go: 'go',
    rs: 'rust',
    java: 'java',
    cs: 'csharp',
    sql: 'sql',
    sh: 'bash',
    yml: 'yaml',
    yaml: 'yaml',
    css: 'css',
    html: 'html',
    xml: 'xml',
    vue: 'vue',
    kt: 'kotlin',
    swift: 'swift',
  };
  return map[ext] ?? '';
}
