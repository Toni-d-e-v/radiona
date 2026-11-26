import { getImageById } from '@radiona/db';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';
import { inlineImageHeaders } from '@/lib/images';

/**
 * Logos and avatars. The organization's logo is public: it is shown on public
 * pages and on the sign-in screen of the portal. A client's logo and people's
 * avatars are for signed-in people of the same organization.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const image = await getImageById(id);
  const notFound = new Response('Not found', { status: 404 });
  if (!image) return notFound;

  if (image.purpose !== 'org_logo') {
    const actor = await getActor();
    if (!actor || actor.orgId !== image.orgId) return notFound;
  }

  let data: Buffer;
  try {
    data = await getStorage().get(image.storageKey);
  } catch {
    return notFound;
  }
  return new Response(new Uint8Array(data), {
    headers: inlineImageHeaders(
      image.mimeType,
      data.byteLength,
      // An image is never replaced in place: a new upload gets a new id.
      image.purpose === 'org_logo'
        ? 'public, max-age=86400, immutable'
        : 'private, max-age=86400, immutable',
    ),
  });
}
