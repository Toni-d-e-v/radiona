'use client';

import { useSyncExternalStore } from 'react';
import type { DocumentIO } from './DocumentTools';

/**
 * The open document's import/export hooks. The editor lives deep in the page,
 * but its tools sit in the toolbar above it, so the editor publishes them here.
 */
let current: { pageId: string; io: DocumentIO } | null = null;
const listeners = new Set<() => void>();

export function publishDocumentIO(pageId: string, io: DocumentIO | null): void {
  if (io) current = { pageId, io };
  else if (current?.pageId === pageId) current = null;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDocumentIO(pageId: string): DocumentIO | null {
  return useSyncExternalStore(
    subscribe,
    () => (current?.pageId === pageId ? current.io : null),
    () => null,
  );
}
