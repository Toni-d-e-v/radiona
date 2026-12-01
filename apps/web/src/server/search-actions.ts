'use server';

import { searchAccessible } from '@radiona/db';
import { rateLimit } from '@/lib/rate-limit';
import { getActor } from '@/lib/session';

export interface QuickResult {
  type: 'page' | 'task' | 'comment';
  title: string;
  projectName: string;
  link: string;
}

/** The ⌘K palette's search: the same permission-filtered search as /search, trimmed. */
export async function quickSearchAction(query: string): Promise<QuickResult[]> {
  const actor = await getActor();
  const q = String(query).trim().slice(0, 200);
  if (!actor || actor.kind !== 'staff' || q.length < 2) return [];
  if (!rateLimit(`quick-search:${actor.id}`, 120, 60_000).ok) return [];
  const results = await searchAccessible(actor, q);
  return results.slice(0, 8).map(({ type, title, projectName, link }) => ({
    type,
    title,
    projectName,
    link,
  }));
}
