import { cookies } from 'next/headers';
import { canUserAccessAttachment, getAttachmentWithOrg, getPublicPageBySlug } from '@radiona/db';
import { contentDisposition } from '@radiona/shared';
import { getStorage } from '@/lib/storage';
import { IMAGE_TYPES, inlineImageHeaders } from '@/lib/images';
import { unlockCookieName, unlockCookieValid } from '@/lib/public-page';

/**
 * An image or file on a public page, for visitors who aren't signed in. It lives
 * under the page's own path so the page's unlock cookie reaches it and the brand
 * domain serves it. Images show in place; anything else (a PDF) downloads.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; id: string }> },
) {
  const { slug, id } = await params;
  const [page, attachment, jar] = await Promise.all([
    getPublicPageBySlug(slug),
    getAttachmentWithOrg(id),
    cookies(),
  ]);
  const notFound = new Response('Not found', { status: 404 });
  // Only this page's own files, never another file reached through its URL.
  if (!page || !attachment || attachment.pageId !== page.id) return notFound;

  const allowed = await canUserAccessAttachment(null, id, 'read', (gate) =>
    gate.passwordHash === null
      ? true
      : unlockCookieValid(
          gate.slug,
          gate.passwordHash,
          jar.get(unlockCookieName(gate.slug))?.value,
        ),
  );
  if (!allowed) return notFound;

  let data: Buffer;
  try {
    data = await getStorage().get(attachment.storageKey);
  } catch {
    return notFound;
  }
  // A password-protected page's files must not sit in a shared cache.
  const cache = page.publicPasswordHash ? 'private, max-age=300' : 'public, max-age=300';
  return new Response(new Uint8Array(data), {
    headers: IMAGE_TYPES.includes(attachment.mimeType)
      ? inlineImageHeaders(attachment.mimeType, data.byteLength, cache)
      : {
          'Content-Type': attachment.mimeType,
          'Content-Disposition': contentDisposition(attachment.filename),
          'Content-Length': String(data.byteLength),
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; sandbox",
          'Cache-Control': cache,
        },
  });
}
