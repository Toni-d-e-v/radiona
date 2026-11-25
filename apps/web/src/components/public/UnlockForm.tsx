'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { unlockPublicAction, type ActionState } from '@/server/publish-actions';
import { Button, Field, FormMessage, Input } from '@/components/ui';

export function UnlockForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(unlockPublicAction, {} as ActionState);
  const router = useRouter();

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="slug" value={slug} />
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Lock className="size-4" />
        This page is password protected.
      </div>
      <Field label="Password">
        <Input name="password" type="password" required autoFocus className="h-10 text-sm" />
      </Field>
      <FormMessage error={state.error} />
      <Button type="submit" variant="primary" size="lg" disabled={pending} className="w-full">
        {pending ? 'Unlocking…' : 'View page'}
      </Button>
    </form>
  );
}
