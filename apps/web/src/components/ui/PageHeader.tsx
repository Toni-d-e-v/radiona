import Link from 'next/link';
import { cn } from '@/lib/cn';

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Title + meta + actions for a page.
 *
 * `title` is optional because a project's sections sit under a tab strip that
 * already names both the project and the section — repeating "Tasks" as an H1
 * directly beneath a selected "Tasks" tab is noise. Those sections pass meta and
 * actions only.
 */
export function PageHeader({
  crumbs,
  title,
  meta,
  actions,
  className,
}: {
  crumbs?: Crumb[];
  title?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        {crumbs && crumbs.length > 0 ? (
          <nav
            aria-label="Breadcrumb"
            className="mb-1.5 flex items-center gap-1 text-meta text-ink-muted"
          >
            {crumbs.map((crumb, i) => (
              <span key={`${crumb.label}-${i}`} className="flex items-center gap-1">
                {i > 0 ? <span className="text-ink-subtle">/</span> : null}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-ink hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  <span>{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        ) : null}
        {title ? <h1 className="truncate text-h2 text-ink">{title}</h1> : null}
        {meta ? (
          <div className={cn('flex flex-wrap items-center gap-3 text-meta', title && 'mt-1.5')}>
            {meta}
          </div>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}
