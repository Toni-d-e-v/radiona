import { canUserAccessAttachment, getAttachmentWithOrg } from '@radiona/db';
import { contentDisposition } from '@radiona/shared';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';

/** Download an attachment. Guests only get files shared with them. */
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
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': attachment.mimeType,
      'Content-Disposition': contentDisposition(attachment.filename),
      'Content-Length': String(data.byteLength),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
