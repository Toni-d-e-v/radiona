'use client';

import { Button } from '@/components/ui';

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h1 className="font-display text-lg font-semibold text-ink">Something broke on this page</h1>
      <p className="text-sm text-ink-muted">
        The page couldn’t finish loading. Try again — if it keeps happening, check the server logs.
      </p>
      <Button type="button" variant="primary" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
