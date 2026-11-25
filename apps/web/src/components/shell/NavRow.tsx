'use client';

import Link, { useLinkStatus } from 'next/link';
import { cn } from '@/lib/cn';

/**
 * The one navigation row.
 *
 * This markup was previously hand-duplicated in the global sidebar and the
 * project sidebar, which is how two navigation systems drift apart: same intent,
 * two sets of paddings, two active treatments. Every rail row — link, tree node,
 * or button — renders through here.
 */
export const NAV_ROW =
  'group flex h-7 w-full items-center gap-2 rounded-sm px-2 text-ui transition-colors';

export function navRowClass(active: boolean): string {
  return cn(
    NAV_ROW,
    active
      ? 'bg-accent-weak font-medium text-ink'
      : 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
  );
}

/** Pages have no loading screen, so the clicked row shows that it heard you. */
function RowIcon({
  icon: Icon,
  active,
}: {
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  const { pending } = useLinkStatus();
  return (
    <Icon
      className={cn(
        'size-4 shrink-0',
        active ? 'text-accent-ink' : 'text-ink-subtle',
        pending && 'animate-pulse text-accent-ink',
      )}
    />
  );
}

export function NavRow({
  href,
  icon: Icon,
  label,
  active,
  badge,
  indent = 0,
  trailing,
  onNavigate,
}: {
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
  label: string;
  active: boolean;
  /** Unread or item count. Zero and undefined both render nothing. */
  badge?: number;
  indent?: number;
  trailing?: React.ReactNode;
  onNavigate?: () => void;
}) {
  return (
    <div className="relative flex items-center" style={{ paddingLeft: indent * 12 }}>
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={cn(navRowClass(active), 'min-w-0 flex-1')}
      >
        {Icon ? <RowIcon icon={Icon} active={active} /> : null}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {badge ? (
          <span
            className={cn(
              'shrink-0 rounded-full px-1.5 text-label tabular',
              'bg-accent text-accent-fg',
            )}
          >
            {badge > 99 ? '99+' : badge}
            <span className="sr-only"> unread</span>
          </span>
        ) : null}
      </Link>
      {trailing ? <span className="absolute right-1 flex items-center">{trailing}</span> : null}
    </div>
  );
}
