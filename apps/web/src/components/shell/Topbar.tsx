'use client';

import { Breadcrumbs } from './Breadcrumbs';
import { RailTrigger } from './Rail';
import { useCrumbs } from './chrome';

/**
 * A thin bar that answers "where am I".
 *
 * It used to hold a search input — a control occupying the one slot reserved for
 * orientation, while the answer to "which client is this project for" lived in a
 * sidebar heading. Search moved into the rail; the trail took its place.
 */
export function Topbar() {
  const crumbs = useCrumbs();

  return (
    <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface/85 px-gutter backdrop-blur">
      <RailTrigger />
      <Breadcrumbs crumbs={crumbs} className="flex-1" />
    </header>
  );
}
