'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import type { ActionState } from './action-state';

export interface ReportOptions {
  /** Suppress the success toast for self-evident actions (a new row appears). */
  quiet?: boolean;
  /**
   * Raise failures as a toast. Off by default: most callers pair this hook with
   * a `<FormMessage>` beside the fields, and showing the same sentence inline
   * *and* in a toast is worse than either alone — the user reads it twice and
   * has to dismiss one. Turn it on only where nothing renders the error inline.
   */
  toastErrors?: boolean;
}

/**
 * Report and reconcile one action result, exactly once.
 *
 * `useActionState` forms mutate the server but keep rendering the props they
 * were handed, so without this a page can show stale data — a document that was
 * just published still offering "Publish".
 */
export function useRefreshOnSuccess(state: ActionState, options: ReportOptions = {}): void {
  const router = useRouter();
  const toast = useToast();
  const seen = useRef<ActionState | null>(null);

  useEffect(() => {
    if (seen.current === state) return;
    seen.current = state;

    if (state.error) {
      if (options.toastErrors) toast.error(state.error);
      return;
    }
    // A redirect is already navigating to fresh data.
    if (!state.ok || state.redirected) return;

    if (state.message && !options.quiet) toast.ok(state.message);

    // Deferred by a tick on purpose. Calling `router.refresh()` synchronously
    // from the effect that reacts to a `useActionState` result folds the refresh
    // into the action's own transition, and that transition then never settles:
    // `pending` stays true, so the submit button sticks on its busy label
    // forever even though the mutation succeeded.
    // Not cleared on unmount: a dialog that closes itself on success would cancel it.
    window.setTimeout(() => router.refresh(), 0);
  }, [state, router, toast, options.quiet, options.toastErrors]);
}
