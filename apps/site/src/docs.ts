import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Marked, type Tokens } from 'marked';
import { GITHUB_URL } from '@/lib';

/**
 * The documentation is the repo's own docs/ folder, read at build time: one
 * source, readable on GitHub and here.
 */
export const DOC_GROUPS: { title: string; docs: { slug: string; title: string }[] }[] = [
  {
    title: 'Start here',
    docs: [
      { slug: 'getting-started', title: 'Getting started' },
      { slug: 'self-hosting', title: 'Self-hosting' },
    ],
  },
  {
    title: 'Using radiona',
    docs: [
      { slug: 'documents', title: 'Documents' },
      { slug: 'tasks', title: 'Tasks' },
      { slug: 'time-and-invoices', title: 'Time and invoices' },
      { slug: 'client-portal', title: 'The client portal' },
    ],
  },
  {
    title: 'Running it',
    docs: [
      { slug: 'permissions', title: 'Who sees what' },
      { slug: 'administration', title: 'Administration' },
    ],
  },
  {
    title: 'Code and AI',
    docs: [
      { slug: 'github', title: 'GitHub' },
      { slug: 'api', title: 'API and MCP' },
    ],
  },
];

export const ALL_DOCS = DOC_GROUPS.flatMap((group) => group.docs);

const DOCS_DIR = join(process.cwd(), '..', '..', 'docs');

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

/** `./tasks.md#x` → `/docs/tasks#x`; other repo paths → GitHub. */
function rewriteHref(href: string): string {
  if (/^[a-z]+:|^#|^\//i.test(href)) return href;
  const doc = /^(?:\.\/)?([\w-]+)\.md(#.*)?$/.exec(href);
  if (doc && ALL_DOCS.some((d) => d.slug === doc[1])) return `/docs/${doc[1]}${doc[2] ?? ''}`;
  return `${GITHUB_URL}/blob/main/docs/${href.replace(/^\.\//, '')}`;
}

export interface RenderedDoc {
  slug: string;
  title: string;
  html: string;
  headings: { id: string; text: string }[];
}

export async function loadDoc(slug: string): Promise<RenderedDoc | null> {
  const entry = ALL_DOCS.find((d) => d.slug === slug);
  if (!entry) return null;
  const source = await readFile(join(DOCS_DIR, `${slug}.md`), 'utf8');
  // The page title comes from the manifest; drop the file's own H1.
  const body = source.replace(/^#\s+.*\n+/, '');
  const headings: { id: string; text: string }[] = [];

  const marked = new Marked({
    gfm: true,
    renderer: {
      heading(
        this: { parser: { parseInline: (t: Tokens.Heading['tokens']) => string } },
        token: Tokens.Heading,
      ) {
        const inner = this.parser.parseInline(token.tokens);
        const id = slugify(token.text);
        if (token.depth === 2) headings.push({ id, text: token.text.replace(/[*`_]/g, '') });
        return `<h${token.depth} id="${id}"><a href="#${id}">${inner}</a></h${token.depth}>\n`;
      },
      link(
        this: { parser: { parseInline: (t: Tokens.Link['tokens']) => string } },
        token: Tokens.Link,
      ) {
        const inner = this.parser.parseInline(token.tokens);
        const href = rewriteHref(token.href);
        const external = /^https?:/.test(href);
        return `<a href="${href}"${external ? ' rel="noreferrer"' : ''}>${inner}</a>`;
      },
    },
  });

  return { slug, title: entry.title, html: await marked.parse(body), headings };
}
