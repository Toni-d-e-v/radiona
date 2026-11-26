import { eq } from 'drizzle-orm';
import { isUuid } from '@radiona/shared';
import { db } from '../client';
import { images } from '../schema';

export type ImageRow = typeof images.$inferSelect;
export type ImagePurpose = ImageRow['purpose'];

export async function createImage(input: {
  orgId: string;
  purpose: ImagePurpose;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  uploaderId: string;
}): Promise<ImageRow> {
  const [row] = await db.insert(images).values(input).returning();
  if (!row) throw new Error('failed to store image');
  return row;
}

export async function getImageById(id: string): Promise<ImageRow | undefined> {
  if (!isUuid(id)) return undefined;
  return db.query.images.findFirst({ where: eq(images.id, id) });
}

export async function deleteImage(id: string): Promise<void> {
  await db.delete(images).where(eq(images.id, id));
}
