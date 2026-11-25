import { cn } from '@/lib/cn';

const DAY_MS = 86_400_000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Whole calendar days from today (negative = past). */
function dayDelta(iso: string): number | null {
  const parsed = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return Math.round((startOfDay(parsed) - startOfDay(new Date())) / DAY_MS);
}

function label(delta: number, parsed: Date): string {
  if (delta === 0) return 'Today';
  if (delta === 1) return 'Tomorrow';
  if (delta === -1) return 'Yesterday';
  if (delta > 1 && delta < 7) return `In ${delta} days`;
  if (delta < -1 && delta > -7) return `${Math.abs(delta)} days ago`;

  const sameYear = parsed.getFullYear() === new Date().getFullYear();
  return parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/**
 * Dates read as language, not as `2026-07-26`. The raw ISO value stays in the
 * `datetime` attribute and the `title`, so precision is never lost — it just
 * isn't what the eye has to parse first.
 *
 * `due` adds overdue/today emphasis; use it only where lateness matters.
 */
export function RelativeDate({
  date,
  due = false,
  className,
}: {
  date: string | Date | null | undefined;
  due?: boolean;
  className?: string;
}) {
  if (!date) return <span className={cn('text-ink-subtle', className)}>—</span>;

  const iso = typeof date === 'string' ? date : date.toISOString();
  const delta = dayDelta(iso);
  if (delta === null) return <span className={cn('text-ink-subtle', className)}>—</span>;

  const parsed = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  const text = label(delta, parsed);
  const tone = !due
    ? 'text-ink-muted'
    : delta < 0
      ? 'font-medium text-danger'
      : delta === 0
        ? 'font-medium text-warn'
        : 'text-ink-muted';

  return (
    <time
      dateTime={iso}
      title={iso.length <= 10 ? iso : `${iso.slice(0, 16).replace('T', ' ')} UTC`}
      // “Today” depends on the viewer's clock and zone, which the server can't know.
      suppressHydrationWarning
      className={cn('tabular whitespace-nowrap', tone, className)}
    >
      {due && delta < 0 ? `Overdue · ${text}` : text}
    </time>
  );
}

/** Minutes as "2h 15m", with the numeric value available to assistive tech. */
export function DurationText({ minutes, className }: { minutes: number; className?: string }) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const short = hours === 0 ? `${rest}m` : rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
  const long = [
    hours > 0 ? `${hours} hour${hours === 1 ? '' : 's'}` : null,
    rest > 0 ? `${rest} minute${rest === 1 ? '' : 's'}` : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={cn('tabular whitespace-nowrap', className)}>
      <span aria-hidden>{short}</span>
      <span className="sr-only">{long || '0 minutes'}</span>
    </span>
  );
}
