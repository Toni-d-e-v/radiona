import 'server-only';
import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { editorSchema } from '@radiona/shared/editor';
import { literalMarkdown, prepareImport } from './import-text';

// The app's own schema, so documents holding mentions (and later custom blocks)
// parse and serialize the same way the collab server and renderers do.
const editor = ServerBlockNoteEditor.create({ schema: editorSchema });

type Blocks = Awaited<ReturnType<typeof editor.tryParseMarkdownToBlocks>>;

export interface ImportedDocument {
  title: string;
  content: Blocks;
  text: string;
}

function inlineText(content: unknown): string {
  if (!Array.isArray(content)) return '';
  return content
    .map((node: unknown) =>
      node && typeof node === 'object' && 'text' in node && typeof node.text === 'string'
        ? node.text
        : node && typeof node === 'object' && 'content' in node
          ? inlineText(node.content)
          : '',
    )
    .join('');
}

/** Plain text for search until the collab server derives its own on first save. */
function plainText(blocks: Blocks): string {
  const lines: string[] = [];
  const walk = (list: Blocks): void => {
    for (const block of list) {
      const line = inlineText(block.content).trim();
      if (line) lines.push(line);
      walk(block.children);
    }
  };
  walk(blocks);
  return lines.join('\n');
}

/** A .md, .mdx or .txt file as a document title and BlockNote blocks. */
export async function importDocument(fileName: string, raw: string): Promise<ImportedDocument> {
  const prepared = prepareImport(fileName, raw);
  let title = prepared.title;
  let content: Blocks;

  if (prepared.kind === 'markdown') {
    content = await editor.tryParseMarkdownToBlocks(prepared.body);
    // A document that opens with its own title: use it rather than repeat it.
    const first = content[0];
    if (first?.type === 'heading' && first.props.level === 1 && first.children.length === 0) {
      const heading = inlineText(first.content).trim();
      if (heading) {
        title = heading.slice(0, 200);
        content = content.slice(1);
      }
    }
  } else {
    content = await editor.tryParseMarkdownToBlocks(literalMarkdown(prepared.body));
  }

  return { title, content, text: plainText(content) };
}

/** Markdown as a stored document: BlockNote blocks plus search text. */
export async function markdownToDocument(
  markdown: string,
): Promise<{ content: Blocks; text: string }> {
  const content = await editor.tryParseMarkdownToBlocks(markdown);
  return { content, text: plainText(content) };
}
