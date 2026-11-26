import { cookies } from 'next/headers';
import { canUserAccessAttachment, getAttachmentWithOrg, getPublicPageBySlug } from '@radiona/db';
import { getStorage } from '@/lib/storage';
import { IMAGE_TYPES, inlineImageHeaders } from '@/lib/images';
import { unlockCookieName, unlockCookieValid } from '@/lib/public-page';

/**
 * An image on a public page, for visitors who aren't signed in. It lives under
 * the page's own path so the page's unlock cookie reaches it and the brand
 * domain serves it.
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
  // Only this page's own images, never another file reached through its URL.
  if (!page || !attachment || attachment.pageId !== page.id) return notFound;
  if (!IMAGE_TYPES.includes(attachment.mimeType)) return notFound;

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
  return new Response(new Uint8Array(data), {
    headers: inlineImageHeaders(
      attachment.mimeType,
      data.byteLength,
      // A password-protected page's images must not sit in a shared cache.
      page.publicPasswordHash ? 'private, max-age=300' : 'public, max-age=300',
    ),
  });
}
