import Link from 'next/link';
import { getOrganizationById, unreadNotificationCount } from '@radiona/db';
import { requireClient } from '@/lib/guards';
import { logoutAction } from '@/server/auth-actions';
import { brandAccentStyle } from '@/lib/branding';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';

export const dynamic = 'force-dynamic';

/**
 * Client portal shell — the agency's shopfront, so it runs at comfortable
 * density and wears the agency's brand (logo + accent), not radiona's.
 * Guarded to client-kind users only; there is deliberately no agency-wide nav.
 */
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireClient();
  const [org, unread] = await Promise.all([
    getOrganizationById(actor.orgId),
    unreadNotificationCount(actor.id),
  ]);

  const brand = brandAccentStyle(org?.primaryColor);

  return (
    <div
      className={cn(
        'density-comfortable flex min-h-screen flex-col bg-canvas',
        brand && 'brand-scope',
      )}
      style={brand}
    >
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-6">
          <Link href="/portal" className="flex min-w-0 items-center gap-2.5">
            {org?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={org.logoUrl} alt="" className="h-7 w-auto object-contain" />
            ) : (
              <span className="size-2.5 rotate-45 rounded-[1px] bg-accent" aria-hidden />
            )}
            <span className="truncate font-display text-base font-semibold tracking-tight text-ink">
              {org?.name ?? 'Portal'}
            </span>
          </Link>

          <div className="flex items-center gap-1">
            <Button asChild size="sm" variant="ghost">
              <Link href="/portal/notifications">
                Notifications{unread > 0 ? ` (${unread})` : ''}
              </Link>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link href="/portal/account">Account</Link>
            </Button>
            <form action={logoutAction}>
              <Button size="sm" variant="ghost">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        {children}
      </main>

      <footer className="border-t border-line py-6">
        <p className="mx-auto max-w-3xl px-6 text-xs text-ink-subtle">
          Shared with you by {org?.name ?? 'your agency'}.
        </p>
      </footer>
    </div>
  );
}
