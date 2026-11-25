'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

export interface Tab {
  href: string;
  label: string;
  /** Match only this exact path (for a section root that shares a prefix). */
  exact?: boolean;
  count?: number;
}

/**
 * Views of the current object.
 *
 * The project's sections used to be a second 240px sidebar, which both ate
 * horizontal space and made "Tasks" appear twice in the navigation meaning two
 * different things. As a tab strip the distinction is structural: the rail moves
 * you between objects, tabs switch how you're looking at one.
 *
 * Scrolls horizontally rather than wrapping, so a phone keeps every section
 * reachable instead of hiding them.
 */
export function TabStrip({ tabs, className }: { tabs: Tab[]; className?: string }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Sections"
      className={cn(
        'relative -mx-gutter overflow-x-auto border-b border-line px-gutter',
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      <ul className="flex min-w-max items-center gap-1">
        {tabs.map((tab) => {
          const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-9 items-center gap-1.5 whitespace-nowrap rounded-t px-2.5 text-ui transition-colors',
                  active
                    ? 'font-medium text-ink'
                    : 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
                )}
              >
                {tab.label}
                {tab.count !== undefined && tab.count > 0 ? (
                  <span className="rounded-full bg-surface-sunken px-1.5 text-[0.625rem] font-medium tabular text-ink-muted">
                    {tab.count}
                  </span>
                ) : null}
                {active ? (
                  // Sits on the container's border, so the indicator and the rule
                  // are the same line rather than two stacked hairlines.
                  <span
                    aria-hidden
                    className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-accent"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
