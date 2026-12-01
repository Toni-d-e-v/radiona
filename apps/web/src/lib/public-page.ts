import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { editorSchema } from '@radiona/shared/editor';
import { escapeHtml } from '@radiona/shared';
import type { PublicPage } from '@radiona/db';
import type { Subject } from '@radiona/shared';
import { hydrateEmbeds, type EmbedPage } from './embeds';
import { linkFileBlocks } from './file-links';

/** Render a stored BlockNote snapshot to HTML for unauthenticated SSR. */
const editor = ServerBlockNoteEditor.create({ schema: editorSchema });

/**
 * Who is reading, for invoices and time reports inside the document: each is
 * filled in with what this viewer may see. `anonymous` (public links) never sees
 * any. Required, so no rendering path can forget it.
 */
export type SnapshotViewer = { subject: Subject; page: EmbedPage } | 'anonymous';

export async function renderSnapshotHtml(
  content: unknown,
  fallbackText: string | null,
  viewer: SnapshotViewer,
): Promise<string> {
  if (Array.isArray(content) && content.length > 0) {
    try {
      const html = linkFileBlocks(
        await editor.blocksToFullHTML(content as Parameters<typeof editor.blocksToFullHTML>[0]),
      );
      return viewer === 'anonymous'
        ? hydrateEmbeds(html, null, { orgId: '', projectId: '', visibility: 'public' })
        : hydrateEmbeds(html, viewer.subject, viewer.page);
    } catch {
      // Fall through to the plaintext rendering below.
    }
  }
  if (!fallbackText) return '';
  return fallbackText
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');
}

// --- public-page unlock cookie (signed, per slug) ----------------------------

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error('AUTH_SECRET is not set.');
  return value;
}

export function unlockCookieName(slug: string): string {
  return `pub_unlock_${slug}`;
}

/** Bound to the password hash, so changing the password revokes every unlock. */
export function unlockCookieValue(slug: string, passwordHash: string): string {
  return createHmac('sha256', secret()).update(`unlock:${slug}:${passwordHash}`).digest('hex');
}

export function unlockCookieValid(
  slug: string,
  passwordHash: string,
  value: string | undefined,
): boolean {
  if (!value) return false;
  const expected = unlockCookieValue(slug, passwordHash);
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Whether a public page is currently expired. */
export function isExpired(page: Pick<PublicPage, 'publicExpiresAt'>): boolean {
  return page.publicExpiresAt !== null && page.publicExpiresAt.getTime() < Date.now();
}
