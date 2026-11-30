import type * as Y from 'yjs';
import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { COLLAB_FRAGMENT } from '@radiona/shared';
import { editorSchema } from '@radiona/shared/editor';

/**
 * Derives the render snapshot + search plaintext from a live Yjs document.
 * `pages.content` is the BlockNote block array (drives public render);
 * `pages.content_text` is its plaintext (drives full-text search).
 */
// The app's own schema, or a document holding a mention could not be read here.
const editor = ServerBlockNoteEditor.create({ schema: editorSchema });

export function deriveSnapshot(doc: Y.Doc): { content: unknown; text: string } {
  const blocks = editor.yDocToBlocks(doc, COLLAB_FRAGMENT);
  return { content: blocks, text: blocksToPlainText(blocks) };
}

/** Flatten a BlockNote block tree into plaintext, walking inline content + children. */
export function blocksToPlainText(blocks: unknown): string {
  const lines: string[] = [];

  const readInline = (content: unknown): string => {
    if (typeof content === 'string') return content;
    if (!Array.isArray(content)) return '';
    return content
      .map((node) => {
        if (node && typeof node === 'object') {
          const record = node as Record<string, unknown>;
          if (typeof record.text === 'string') return record.text;
          // A mention reads as "@Name", so search finds who was mentioned.
          if (record.type === 'mention' && record.props && typeof record.props === 'object') {
            const name = (record.props as Record<string, unknown>).name;
            return typeof name === 'string' ? `@${name}` : '';
          }
          // Links wrap their own inline content array.
          if (Array.isArray(record.content)) return readInline(record.content);
        }
        return '';
      })
      .join('');
  };

  const walk = (nodes: unknown): void => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue;
      const record = node as Record<string, unknown>;
      const line = readInline(record.content).trim();
      if (line) lines.push(line);
      if (Array.isArray(record.children)) walk(record.children);
    }
  };

  walk(blocks);
  return lines.join('\n');
}

/** Rebuild a Yjs document from a stored snapshot; null when there is nothing to rebuild. */
export function docFromSnapshot(content: unknown): Y.Doc | null {
  if (!Array.isArray(content) || content.length === 0) return null;
  try {
    return editor.blocksToYDoc(
      content as Parameters<typeof editor.blocksToYDoc>[0],
      COLLAB_FRAGMENT,
    );
  } catch (error) {
    console.error('[collab] could not rebuild a document from its snapshot:', error);
    return null;
  }
}
