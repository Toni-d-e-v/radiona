import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ServerBlockNoteEditor } from '@blocknote/server-util';
import type { PublicPage } from '@radiona/db';

/** Render a stored BlockNote snapshot to HTML for unauthenticated SSR. */
const editor = ServerBlockNoteEditor.create();

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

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
  return process.env.AUTH_SECRET ?? 'insecure-dev-secret';
}

export function unlockCookieName(slug: string): string {
  return `pub_unlock_${slug}`;
}

export function unlockCookieValue(slug: string): string {
  return createHmac('sha256', secret()).update(`unlock:${slug}`).digest('hex');
}

export function unlockCookieValid(slug: string, value: string | undefined): boolean {
  if (!value) return false;
  const expected = unlockCookieValue(slug);
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Whether a public page is currently expired. */
export function isExpired(page: Pick<PublicPage, 'publicExpiresAt'>): boolean {
  return page.publicExpiresAt !== null && page.publicExpiresAt.getTime() < Date.now();
}
