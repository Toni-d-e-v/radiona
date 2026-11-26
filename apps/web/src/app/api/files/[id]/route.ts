import { canUserAccessAttachment, getAttachmentWithOrg } from '@radiona/db';
import { contentDisposition } from '@radiona/shared';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';
import { IMAGE_TYPES, inlineImageHeaders } from '@/lib/images';

/**
 * Download a file, or show an image placed in a document or comment. Signed-in
 * only: images on a public page are served through `/p/[slug]/files/[id]`.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor) return new Response('Unauthenticated', { status: 401 });

  const { id } = await params;
  // Not found and not allowed look the same, so ids can't be probed.
  if (!(await canUserAccessAttachment(actor.id, id, 'read'))) {
    return new Response('Not found', { status: 404 });
  }
  const attachment = await getAttachmentWithOrg(id);
  if (!attachment) return new Response('Not found', { status: 404 });

  let data: Buffer;
  try {
    data = await getStorage().get(attachment.storageKey);
  } catch (error) {
    console.error(`[files] missing blob ${attachment.storageKey}:`, error);
    return new Response('This file is missing from storage.', { status: 404 });
  }

  // Images living in a document or comment are shown in place; anything else downloads.
  const inline =
    (attachment.pageId !== null || attachment.commentId !== null) &&
    IMAGE_TYPES.includes(attachment.mimeType);
  return new Response(new Uint8Array(data), {
    headers: inline
      ? inlineImageHeaders(attachment.mimeType, data.byteLength, 'private, max-age=300')
      : {
          'Content-Type': attachment.mimeType,
          'Content-Disposition': contentDisposition(attachment.filename),
          'Content-Length': String(data.byteLength),
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-store',
        },
  });
}
