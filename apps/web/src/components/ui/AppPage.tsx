import { cn } from '@/lib/cn';

/**
 * The page frame. Every content route opens with one of exactly three measures.
 *
 * Before this, pages hand-picked `max-w-2xl`/`3xl`/`4xl`/`5xl`/`46rem` with
 * `mx-auto`, so the content column jumped horizontally on every navigation —
 * which reads as instability far more than any individual page reads as wrong.
 *
 * - `prose`   — reading and writing: documents, invoices, single records.
 * - `default` — working surfaces: grids, boards, dashboards.
 * - `full`    — edge-to-edge: wide grids and boards that need the room.
 */
const WIDTHS = {
  prose: 'max-w-[46rem]',
  default: 'max-w-[72rem]',
  full: 'max-w-none',
} as const;

export function AppPage({
  width = 'default',
  children,
  className,
}: {
  width?: keyof typeof WIDTHS;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'mx-auto flex w-full flex-col gap-[var(--section-gap)]',
        WIDTHS[width],
        className,
      )}
    >
      {children}
    </div>
  );
}
