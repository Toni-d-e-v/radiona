import { cn } from '@/lib/cn';

/**
 * Title + meta + actions for a page.
 *
 * `title` is optional because a project's sections sit under a tab strip that
 * already names both the project and the section — repeating "Tasks" as an H1
 * directly beneath a selected "Tasks" tab is noise. Those sections pass meta and
 * actions only.
 */
export function PageHeader({
  title,
  meta,
  actions,
  className,
}: {
  title?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        {title ? <h1 className="text-h2 text-ink [overflow-wrap:anywhere]">{title}</h1> : null}
        {meta ? (
          <div
            className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-meta', title && 'mt-1')}
          >
            {meta}
          </div>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
