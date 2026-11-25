'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { PageTreeItem } from '@radiona/db';

export interface RailDocsState {
  projectId: string;
  pages: PageTreeItem[];
  canWrite: boolean;
}

interface RailDocsApi {
  docs: RailDocsState | null;
  publish: (next: RailDocsState | null) => void;
}

const RailDocsContext = createContext<RailDocsApi | null>(null);

/**
 * Lets the rail show the active project's document tree.
 *
 * The rail lives in the app layout, but the document tree is only known to the
 * project layout further down — and a Next layout can't read the pathname to
 * fetch it itself. So the project layout publishes its already-fetched, already
 * permission-filtered page list up into this context, and the rail renders it.
 *
 * The alternative would be fetching every project's pages in the app layout (far
 * too much work per navigation) or a client-side round trip (a visible delay on
 * every project switch).
 */
export function RailDocsProvider({ children }: { children: React.ReactNode }) {
  const [docs, setDocs] = useState<RailDocsState | null>(null);
  const api = useMemo<RailDocsApi>(() => ({ docs, publish: setDocs }), [docs]);
  return <RailDocsContext.Provider value={api}>{children}</RailDocsContext.Provider>;
}

export function useRailDocs(): RailDocsState | null {
  return useContext(RailDocsContext)?.docs ?? null;
}

/**
 * Rendered by the project layout. Publishes the tree on mount and clears it when
 * the user leaves the project, so the rail can't show a stale document list.
 */
export function RailDocsSync({
  projectId,
  pages,
  canWrite,
}: {
  projectId: string;
  pages: PageTreeItem[];
  canWrite: boolean;
}) {
  const api = useContext(RailDocsContext);

  useEffect(() => {
    api?.publish({ projectId, pages, canWrite });
    return () => api?.publish(null);
    // `pages` is a fresh array each render; its identity is not the signal —
    // the project and the serialized tree are.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    projectId,
    canWrite,
    JSON.stringify(
      pages.map((page) => [page.id, page.title, page.parentId, page.sortOrder, page.visibility]),
    ),
  ]);

  return null;
}
