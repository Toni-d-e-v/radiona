/**
 * Planning a docs sync, kept free of I/O so it can be tested on its own. A
 * repository's markdown under `docsPath` becomes one page per file, with a page
 * per subfolder grouping its files, all beneath the repo's root page.
 */

export interface TreeFile {
  path: string;
  sha: string;
  size: number;
}

export interface SourceRow {
  path: string;
  blobSha: string | null;
  pageId: string;
}

const DOC_EXTENSIONS = /\.(md|mdx|markdown)$/i;
export const MAX_DOC_BYTES = 1024 * 1024;
export const MAX_DOC_FILES = 500;

/** `docs`, `/docs/`, `./docs` → `docs`; empty or `.` means the whole repository. */
export function normalizeDocsPath(input: string): string {
  return input
    .trim()
    .replace(/^\.?\/+/, '')
    .replace(/\/+$/, '')
    .replace(/^\.$/, '');
}

export function isSafeDocsPath(path: string): boolean {
  return path === '' || (/^[\w.\- /]+$/.test(path) && !path.split('/').includes('..'));
}

/** The markdown files a sync mirrors, in a stable order. */
export function docFiles(tree: TreeFile[], docsPath: string): TreeFile[] {
  const prefix = docsPath ? `${docsPath}/` : '';
  return tree
    .filter(
      (entry) =>
        entry.path.startsWith(prefix) &&
        DOC_EXTENSIONS.test(entry.path) &&
        entry.size <= MAX_DOC_BYTES &&
        // Dot-folders (.github, .vitepress) hold tooling, not documents.
        !entry.path
          .slice(prefix.length)
          .split('/')
          .some((part) => part.startsWith('.')),
    )
    .sort((a, b) => a.path.localeCompare(b.path))
    .slice(0, MAX_DOC_FILES);
}

/** Folder keys (ending in `/`) between the docs root and a file, outermost first. */
export function folderChain(docsPath: string, filePath: string): string[] {
  const prefix = docsPath ? `${docsPath}/` : '';
  const parts = filePath.slice(prefix.length).split('/').slice(0, -1);
  return parts.map((_, index) => `${prefix}${parts.slice(0, index + 1).join('/')}/`);
}

/** The folder key a file or folder sits in, or null for the docs root. */
export function parentFolder(docsPath: string, path: string): string | null {
  const chain = folderChain(docsPath, path.endsWith('/') ? path.slice(0, -1) : path);
  return chain.at(-1) ?? null;
}

export function folderTitle(folder: string): string {
  const name = folder.replace(/\/$/, '').split('/').pop() ?? folder;
  return name.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

export interface SyncPlan {
  /** Folders to make sure exist, outermost first. */
  folders: string[];
  /** Files that are new or whose content changed. */
  changed: TreeFile[];
  /** Files already mirrored at this blob. */
  unchanged: TreeFile[];
  /** Mirrored paths that are gone from the repository. */
  removed: SourceRow[];
}

export function planSync(files: TreeFile[], docsPath: string, sources: SourceRow[]): SyncPlan {
  const byPath = new Map(sources.map((source) => [source.path, source]));
  const folders = [...new Set(files.flatMap((file) => folderChain(docsPath, file.path)))].sort(
    (a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b),
  );
  const wanted = new Set([...folders, ...files.map((file) => file.path)]);
  const changed: TreeFile[] = [];
  const unchanged: TreeFile[] = [];
  for (const file of files) {
    if (byPath.get(file.path)?.blobSha === file.sha) unchanged.push(file);
    else changed.push(file);
  }
  return {
    folders,
    changed,
    unchanged,
    removed: sources.filter((source) => !wanted.has(source.path)),
  };
}

/** Whether a push touched anything under the docs path. */
export function pushTouchesDocs(
  commits: { added?: string[]; modified?: string[]; removed?: string[] }[],
  docsPath: string,
): boolean {
  const prefix = docsPath ? `${docsPath}/` : '';
  return commits.some((commit) =>
    [...(commit.added ?? []), ...(commit.modified ?? []), ...(commit.removed ?? [])].some(
      (path) => path.startsWith(prefix) && DOC_EXTENSIONS.test(path),
    ),
  );
}
