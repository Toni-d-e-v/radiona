import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  canUserAccessPage,
  canUserAccessProject,
  createAttachment,
  getPageById,
  getProjectOrg,
  recordActivity,
} from '@radiona/db';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';
import { documentFileType, MAX_IMAGE_BYTES, sniffImage } from '@/lib/images';

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

function storageName(projectId: string, name: string): string {
  const safe = name.replace(/[^\w.-]+/g, '_').slice(0, 120) || 'file';
  return `${projectId}/${randomUUID()}-${safe}`;
}

/**
 * Upload a project file (requires project write access), or — with `pageId` — an
 * image placed in that document (requires write access to the document). Returns
 * the URL the editor stores.
 */
export async function POST(request: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });

  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Missing file' }, { status: 400 });
  }

  const pageId = String(form.get('pageId') ?? '');
  if (pageId) {
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Files can be up to 25 MB.' }, { status: 413 });
    }
    // The project comes from the document, never from the form.
    const page = await getPageById(pageId);
    if (!page || !(await canUserAccessPage(actor.id, pageId, 'write'))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const data = Buffer.from(await file.arrayBuffer());
    // The type comes from the bytes, never from the browser: an image is shown in
    // place, a PDF is a PDF, and anything else is served as a plain download.
    const image = sniffImage(data);
    if (image && file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Images can be up to 10 MB.' }, { status: 413 });
    }
    const mimeType = image ?? documentFileType(data);
    const storageKey = storageName(page.projectId, file.name);
    await getStorage().put(storageKey, data, mimeType);
    const row = await createAttachment({
      projectId: page.projectId,
      pageId: page.id,
      uploaderId: actor.id,
      storageKey,
      filename: file.name.slice(0, 200) || (image ? 'image' : 'file'),
      mimeType,
      sizeBytes: file.size,
    });
    return NextResponse.json({ id: row.id, url: `/api/files/${row.id}` });
  }

  const projectId = String(form.get('projectId') ?? '');
  if (!projectId) return NextResponse.json({ error: 'Missing project' }, { status: 400 });
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'File too large' }, { status: 413 });
  }
  if (!(await canUserAccessProject(actor.id, projectId, 'write'))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const storageKey = storageName(projectId, file.name);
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
