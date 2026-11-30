import {
  cleanNotionCode,
  looksLikeMarkdown,
  normalizeLineEndings,
} from '../components/editor/markdown-paste';

export interface PreparedImport {
  /** From front matter, else the file name. A leading `# Heading` may still replace it. */
  title: string;
  /** Markdown to parse, or plain text to keep as paragraphs. */
  kind: 'markdown' | 'text';
  body: string;
}

const FRONT_MATTER = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/** "Project notes.v2.md" → "Project notes.v2". */
export function titleFromFileName(fileName: string): string {
  const base = fileName.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');
  return base.trim().slice(0, 200) || 'Imported document';
}

/** MDX `import` / `export` statements are code for a bundler, not document text. */
function dropModuleLines(markdown: string): string {
  let fence: string | null = null;
  return markdown
    .split('\n')
    .filter((line) => {
      const marker = FENCE.exec(line)?.[1];
      if (marker) {
        if (fence === null) fence = marker;
        else if (marker.startsWith(fence.charAt(0)) && marker.length >= fence.length) fence = null;
        return true;
      }
      return fence !== null || !/^(import|export)\s/.test(line);
    })
    .join('\n');
}

/** Turn an uploaded file's text into what the document is built from. */
export function prepareImport(fileName: string, raw: string): PreparedImport {
  let text = normalizeLineEndings(raw.replace(/^\uFEFF/, ''));
  let title = titleFromFileName(fileName);

  const front = FRONT_MATTER.exec(text);
  if (front) {
    const declared = /^title:\s*["']?(.+?)["']?\s*$/m.exec(front[1] ?? '')?.[1];
    if (declared) title = declared.slice(0, 200);
    text = text.slice(front[0].length);
  }

  const extension = /\.([^.]+)$/.exec(fileName)?.[1]?.toLowerCase();
  if (extension === 'mdx') text = dropModuleLines(text);
  const markdown = extension !== 'txt' || looksLikeMarkdown(text);
  return {
    title,
    kind: markdown ? 'markdown' : 'text',
    body: markdown ? cleanNotionCode(text) : text,
  };
}

/**
 * Plain text as Markdown that reads back literally: its asterisks and hashes are
 * not formatting, blank lines split paragraphs, and single line breaks stay.
 */
export function literalMarkdown(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((paragraph) =>
      paragraph
        .split('\n')
        .map((line) => line.trimEnd().replace(/([\\`*_{}[\]()#+\-.!|<>~])/g, '\\$1'))
        // A Markdown hard break (`\\`) would come back with a stray leading space.
        .join('<br>'),
    )
    .join('\n\n');
}
