import 'server-only';
import { createHash } from 'node:crypto';
import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { signInternalWrite } from '@radiona/shared/collab';
import { editorSchema } from '@radiona/shared/editor';
import { markdownToDocument } from './import-document';

/**
 * Page content for machines: markdown out (API, MCP), and writes that go through
 * the collab server's live room so editors who have the page open see the change
 * and the CRDT state stays the source of truth (see apps/collab/src/internal.ts).
 */

const editor = ServerBlockNoteEditor.create({ schema: editorSchema });
type Blocks = Parameters<typeof editor.blocksToMarkdownLossy>[0];

/** A stored snapshot as markdown. Lossy by design: colours and widths are dropped. */
export async function blocksToMarkdown(content: unknown): Promise<string> {
  if (!Array.isArray(content) || content.length === 0) return '';
  try {
    return await editor.blocksToMarkdownLossy(content as Blocks);
  } catch {
    return '';
  }
}

export { markdownToDocument };

function collabInternalUrl(): string {
  return process.env.COLLAB_INTERNAL_URL ?? `http://127.0.0.1:${process.env.COLLAB_PORT ?? '1234'}`;
}

export class PageWriteError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Replace a page's whole document with `blocks` as `userId`. The caller has
 * already checked write access; the collab server checks it again.
 */
export async function replacePageBlocks(
  pageId: string,
  userId: string,
  blocks: unknown[],
): Promise<void> {
  const secret = process.env.COLLAB_SECRET;
  if (!secret) throw new PageWriteError('COLLAB_SECRET is not set', 500);
  const body = JSON.stringify({ blocks });
  const bodySha256 = createHash('sha256').update(body).digest('hex');
  const token = await signInternalWrite({ pageId, userId, bodySha256 }, secret);

  let response: Response;
  try {
    response = await fetch(`${collabInternalUrl()}/internal/pages/${pageId}/replace`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error('[page-content] collab server unreachable:', error);
    throw new PageWriteError('The collaboration server isn’t reachable', 503);
  }
  if (!response.ok) {
    const status = response.status === 400 ? 400 : response.status === 403 ? 403 : 502;
    throw new PageWriteError(
      `The collaboration server refused the write (${response.status})`,
      status,
    );
  }
}

/** Markdown in, through the live room. */
export async function replacePageMarkdown(
  pageId: string,
  userId: string,
  markdown: string,
): Promise<void> {
  const { content } = await markdownToDocument(markdown);
  await replacePageBlocks(pageId, userId, content);
}
