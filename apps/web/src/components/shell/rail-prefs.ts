'use client';

import { useSyncExternalStore } from 'react';

/**
 * Pinned and recently opened projects, per browser. A tiny external store so the
 * rail's shortcuts and the tree's pin buttons stay in step, across tabs too.
 */

const PINNED = 'radiona:rail:pinned';
const RECENT = 'radiona:rail:recent';
const MAX_RECENT = 5;
const EMPTY: string[] = [];

const listeners = new Set<() => void>();
const cache = new Map<string, string[]>();

function read(key: string): string[] {
  const cached = cache.get(key);
  if (cached) return cached;
  let value = EMPTY;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]');
    if (Array.isArray(parsed)) value = parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    // Storage unavailable or corrupt: start empty.
  }
  cache.set(key, value);
  return value;
}

function write(key: string, value: string[]): void {
  cache.set(key, value);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Non-fatal: it still works for this tab.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === PINNED || event.key === RECENT) {
      cache.delete(event.key);
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function usePinned(): string[] {
  return useSyncExternalStore(
    subscribe,
    () => read(PINNED),
    () => EMPTY,
  );
}

export function useRecent(): string[] {
  return useSyncExternalStore(
    subscribe,
    () => read(RECENT),
    () => EMPTY,
  );
}

export function togglePinned(projectId: string): void {
  const pinned = read(PINNED);
  write(
    PINNED,
    pinned.includes(projectId) ? pinned.filter((id) => id !== projectId) : [...pinned, projectId],
  );
}

export function rememberProject(projectId: string): void {
  const recent = read(RECENT);
  if (recent[0] === projectId) return;
  write(RECENT, [projectId, ...recent.filter((id) => id !== projectId)].slice(0, MAX_RECENT));
}
