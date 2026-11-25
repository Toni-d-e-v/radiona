import Link from 'next/link';
import { redirect } from 'next/navigation';
import { instanceHasNoUsers } from '@radiona/db';
import { getActor } from '@/lib/session';
import { Button } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const actor = await getActor();
  if (actor) redirect(actor.kind === 'staff' ? '/dashboard' : '/portal');

  const firstRun = await instanceHasNoUsers();

  return (
    <main className="density-comfortable flex min-h-screen flex-col items-center justify-center gap-6 bg-canvas px-6">
      <div className="flex w-full max-w-md flex-col gap-5">
        <span className="flex items-center gap-2 font-display text-base font-semibold tracking-tight text-ink">
          <span className="size-2.5 rotate-45 rounded-[1px] bg-accent" aria-hidden />
          radiona
        </span>

        <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-ink">
          The workshop for your client work.
        </h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          Documents, tasks, time, and invoices for every client — with a portal that shows them
          exactly what you want them to see, and nothing else.
        </p>

        <div>
          <Button asChild variant="primary" size="lg">
            <Link href={firstRun ? '/signup' : '/login'}>
              {firstRun ? 'Create your workspace' : 'Sign in'}
            </Link>
          </Button>
        </div>

        {firstRun ? (
          <p className="text-xs text-ink-subtle">
            The first account becomes the owner of this instance.
          </p>
        ) : null}
      </div>
    </main>
  );
}
