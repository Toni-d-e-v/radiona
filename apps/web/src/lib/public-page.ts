import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { editorSchema } from '@radiona/shared/editor';
import { escapeHtml } from '@radiona/shared';
import type { PublicPage } from '@radiona/db';

/** Render a stored BlockNote snapshot to HTML for unauthenticated SSR. */
const editor = ServerBlockNoteEditor.create({ schema: editorSchema });

export async function renderSnapshotHtml(
  content: unknown,
  fallbackText: string | null,
): Promise<string> {
  if (Array.isArray(content) && content.length > 0) {
    try {
      return await editor.blocksToFullHTML(
        content as Parameters<typeof editor.blocksToFullHTML>[0],
      );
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
