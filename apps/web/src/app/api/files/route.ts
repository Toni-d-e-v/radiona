import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { canUserAccessProject, createAttachment, getProjectOrg, recordActivity } from '@radiona/db';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

/** Upload a file and attach it to a project (requires project write access). */
export async function POST(request: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });

  const form = await request.formData();
  const projectId = String(form.get('projectId') ?? '');
  const file = form.get('file');
  if (!projectId || !(file instanceof File)) {
    return NextResponse.json({ error: 'Missing file or project' }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'File too large' }, { status: 413 });
  }
  if (!(await canUserAccessProject(actor.id, projectId, 'write'))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const safeName = file.name.replace(/[^\w.-]+/g, '_').slice(0, 120) || 'file';
  const storageKey = `${projectId}/${randomUUID()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await getStorage().put(storageKey, buffer, file.type || 'application/octet-stream');

  const row = await createAttachment({
    projectId,
    uploaderId: actor.id,
    storageKey,
    filename: file.name.slice(0, 200),
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
  });

  const org = await getProjectOrg(projectId);
  if (org) {
    await recordActivity({
      orgId: org.orgId,
      projectId,
      actorId: actor.id,
      action: 'uploaded',
      entityType: 'file',
      entityId: row.id,
    });
  }
  return NextResponse.json({ id: row.id, filename: row.filename });
}
