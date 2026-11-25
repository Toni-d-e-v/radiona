import Link from 'next/link';

/** Centered card for the auth screens. Comfortable density, quiet chrome. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="density-comfortable flex min-h-screen flex-col items-center justify-center bg-canvas px-6 py-12">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mb-8 flex items-center gap-2 font-display text-base font-semibold tracking-tight text-ink"
        >
          <span className="size-2.5 rotate-45 rounded-[1px] bg-accent" aria-hidden />
          radiona
        </Link>

        <div className="rounded-lg border border-line bg-surface p-6">
          <h1 className="font-display text-lg font-semibold tracking-tight text-ink">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-ink-muted">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </div>

        {footer ? <div className="mt-4 text-sm text-ink-muted">{footer}</div> : null}
      </div>
    </div>
  );
}
