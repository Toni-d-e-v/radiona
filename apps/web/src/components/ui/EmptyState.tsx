import { cn } from '@/lib/cn';

/** An empty screen is an invitation to act, not a dead end. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-6 py-14 text-center',
        className,
      )}
    >
      {Icon ? <Icon className="mb-1 size-6 text-ink-subtle" /> : null}
      <p className="text-h3 text-ink">{title}</p>
      {description ? <p className="max-w-md text-ui text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
