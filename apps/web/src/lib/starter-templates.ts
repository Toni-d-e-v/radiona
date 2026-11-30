import 'server-only';
import { starterToStructure, type TemplateStructure } from '@radiona/shared';
import { markdownToDocument } from './import-document';

/** A built-in starter as the structure project creation clones; null for an unknown id. */
export async function starterStructure(id: string): Promise<TemplateStructure | null> {
  return starterToStructure(id, markdownToDocument);
}
