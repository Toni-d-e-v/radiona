import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Where you are, in the topbar, on every screen.
 *
 * The prime slot in the header was previously a search input — a control, not a
 * location — so a project page never said which client it belonged to unless you
 * looked at the second sidebar. The trail answers that permanently, and it is
 * also the fastest way back up the hierarchy.
 *
 * The last crumb is the current page and is not a link.
 */
export function Breadcrumbs({ crumbs, className }: { crumbs: Crumb[]; className?: string }) {
  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={cn('min-w-0', className)}>
      <ol className="flex min-w-0 items-center gap-0.5 text-ui">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li
              key={`${crumb.label}-${index}`}
              className={cn(
                'min-w-0 items-center gap-0.5',
                // A phone has room for where you are and one step up.
                index < crumbs.length - 2 ? 'hidden sm:flex' : 'flex',
              )}
            >
              {index > 0 ? (
                <ChevronRight
                  className={cn(
                    'size-3 shrink-0 text-ink-subtle',
                    index === crumbs.length - 2 && 'hidden sm:block',
                  )}
                  aria-hidden
                />
              ) : null}
              {crumb.href && !last ? (
                <Link
                  href={crumb.href}
                  className="max-w-[12rem] truncate rounded px-1 py-0.5 text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? 'page' : undefined}
                  className={cn(
                    'max-w-[16rem] truncate px-1 py-0.5',
                    last ? 'font-medium text-ink' : 'text-ink-muted',
                  )}
                >
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
