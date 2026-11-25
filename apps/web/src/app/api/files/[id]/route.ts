import { canUserAccessProject, getAttachmentWithOrg } from '@radiona/db';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';

/** Download an attachment (requires read access to its project). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor) return new Response('Unauthenticated', { status: 401 });

  const { id } = await params;
  const attachment = await getAttachmentWithOrg(id);
  if (!attachment || attachment.orgId !== actor.orgId) {
    return new Response('Not found', { status: 404 });
  }
  if (!(await canUserAccessProject(actor.id, attachment.projectId, 'read'))) {
    return new Response('Forbidden', { status: 403 });
  }

  const data = await getStorage().get(attachment.storageKey);
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': attachment.mimeType,
      'Content-Disposition': `attachment; filename="${attachment.filename.replace(/"/g, '')}"`,
      'Content-Length': String(attachment.sizeBytes),
    },
  });
}
