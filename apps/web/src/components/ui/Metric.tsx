import Link from 'next/link';
import { cn } from '@/lib/cn';

/**
 * One number, one meaning, one destination.
 *
 * This markup was previously redeclared inside both the dashboard and the project
 * overview with different type ramps and different padding — two "the same" tiles
 * that never looked the same. Metrics always link: a number you can't act on is
 * decoration.
 */
export function Metric({
  href,
  icon: Icon,
  label,
  value,
  detail,
  tone = 'default',
  className,
}: {
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  /** `alert` marks a number that needs attention (overdue, blocked). */
  tone?: 'default' | 'alert';
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'flex min-w-0 flex-col gap-1 rounded-lg border border-line bg-surface px-4 py-3',
        'transition-colors hover:border-line-strong hover:bg-surface-sunken',
        className,
      )}
    >
      <span className="flex items-center gap-1.5 text-label text-ink-subtle">
        {Icon ? <Icon className="size-3.5" /> : null}
        {label}
      </span>
      <span
        className={cn('break-words text-h2 tabular', tone === 'alert' ? 'text-danger' : 'text-ink')}
      >
        {value}
      </span>
      {detail ? <span className="truncate text-meta text-ink-muted">{detail}</span> : null}
    </Link>
  );
}
