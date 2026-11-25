'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/cn';

export interface InvoiceTab {
  /** The `status` param; null is "All". */
  value: string | null;
  label: string;
  count: number;
}

/** Status as tabs with counts: one click, and you see what's there before you click. */
export function InvoiceStatusTabs({ tabs }: { tabs: InvoiceTab[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get('status');
  const known = tabs.some((tab) => tab.value === current);

  function hrefFor(value: string | null): string {
    const next = new URLSearchParams(searchParams.toString());
    if (value) next.set('status', value);
    else next.delete('status');
    const query = next.toString();
    return query ? `${pathname}?${query}` : pathname;
  }

  return (
    <nav aria-label="Invoice status" className="overflow-x-auto border-b border-line">
      <ul className="flex min-w-max">
        {tabs.map((tab) => {
          const active = known ? tab.value === current : tab.value === null;
          return (
            <li key={tab.label}>
              <Link
                href={hrefFor(tab.value)}
                scroll={false}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'flex h-9 items-center gap-1.5 border-b-2 px-3 text-ui transition-colors',
                  active
                    ? 'border-accent font-medium text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink',
                )}
              >
                {tab.label}
                <span className="tabular text-meta text-ink-subtle">{tab.count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
