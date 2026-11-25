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
        'flex flex-col items-center justify-center gap-2 px-6 py-12 text-center',
        className,
      )}
    >
      {Icon ? <Icon className="size-4 text-ink-subtle" /> : null}
      <p className="text-ui font-medium text-ink">{title}</p>
      {description ? (
        <p className="max-w-sm text-meta font-normal text-ink-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
