import Link from 'next/link';
import { Button } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="density-comfortable flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas px-6 text-center">
      <p className="font-mono text-xs tracking-widest text-ink-subtle">404</p>
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">
        We can’t find that page
      </h1>
      <p className="max-w-sm text-sm text-ink-muted">
        It may have been archived, or you may not have access to it.
      </p>
      <Button asChild variant="primary">
        <Link href="/">Go home</Link>
      </Button>
    </main>
  );
}
