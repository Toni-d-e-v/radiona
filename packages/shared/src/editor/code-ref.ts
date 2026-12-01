/** Helpers for repository references, shared by the editor and the server. */

export const repoRefKinds = ['file', 'commit', 'pull', 'issue'] as const;
export type RepoRefKind = (typeof repoRefKinds)[number];

const REPO = /^[\w.-]+\/[\w.-]+$/;
const SHA = /^[0-9a-f]{7,40}$/;

/** A GitHub link to exactly these lines at this commit, or null if anything is off. */
export function codeRefPermalink(ref: {
  repo: string;
  path: string;
  sha: string;
  startLine: number;
  endLine: number;
}): string | null {
  if (!REPO.test(ref.repo) || !SHA.test(ref.sha) || !ref.path || ref.path.includes('..')) {
    return null;
  }
  const path = ref.path.split('/').map(encodeURIComponent).join('/');
  const lines =
    ref.startLine === ref.endLine ? `L${ref.startLine}` : `L${ref.startLine}-L${ref.endLine}`;
  return `https://github.com/${ref.repo}/blob/${ref.sha}/${path}#${lines}`;
}

/** Where a `#` tag points on GitHub. */
export function repoRefUrl(repo: string, kind: RepoRefKind, target: string): string | null {
  if (!REPO.test(repo) || !target) return null;
  switch (kind) {
    case 'file':
      return target.includes('..')
        ? null
        : `https://github.com/${repo}/blob/HEAD/${target.split('/').map(encodeURIComponent).join('/')}`;
    case 'commit':
      return SHA.test(target) ? `https://github.com/${repo}/commit/${target}` : null;
    case 'pull':
      return /^\d+$/.test(target) ? `https://github.com/${repo}/pull/${target}` : null;
    case 'issue':
      return /^\d+$/.test(target) ? `https://github.com/${repo}/issues/${target}` : null;
  }
}
