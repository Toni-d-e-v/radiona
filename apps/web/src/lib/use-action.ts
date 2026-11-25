'use client';

import { useCallback, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import type { ActionState } from './action-state';

/**
 * A call to a server action, deferred. A thunk rather than an
 * `(action, formData)` pair because the actions in this app take three different
 * shapes — `(formData)`, `(prev, formData)`, and a typed object — and the caller
 * is the only one that knows which.
 */
type ActionCall = () => Promise<ActionState>;

export interface RunOptions {
  /** Overrides the action's own success message. Pass `null` to stay silent. */
  successMessage?: string | null;
  /** Applied before the request so the UI moves immediately. */
  optimistic?: () => void;
  /** Undo the optimistic change when the server rejects it. */
  rollback?: () => void;
  /** Offered in the success toast. */
  undo?: () => void;
}

/**
 * The app's one mutation path for non-form interactions — dragging a card,
 * picking a status, toggling a flag.
 *
 * The shape matters: apply the optimistic change, fire the action, and reconcile
 * in a transition. The user never waits on the network to see their own edit,
 * and a rejection rolls back with a loud toast instead of silently reverting on
 * the next render.
 */
export function useAction(): {
  run: (call: ActionCall, options?: RunOptions) => Promise<boolean>;
  pending: boolean;
} {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    async (call: ActionCall, options: RunOptions = {}) => {
      options.optimistic?.();

      let result: ActionState;
      try {
        result = await call();
      } catch (error) {
        // `redirect()` surfaces as a rejection; the router is already navigating.
        if (isRedirect(error)) return true;
        // A thrown action means the request never landed — network, deploy, or a
        // crash. Treat it exactly like a rejection so the UI can't strand the
        // optimistic state.
        options.rollback?.();
        toast.error('That didn’t save — check your connection and try again.');
        return false;
      }

      if (result.error) {
        options.rollback?.();
        toast.error(result.error);
        return false;
      }

      const message =
        options.successMessage === undefined ? result.message : options.successMessage;
      if (message) {
        toast.ok(
          message,
          options.undo ? { action: { label: 'Undo', onAction: options.undo } } : undefined,
        );
      }

      // Reconcile server state behind the already-updated UI. In a transition so
      // it never blocks input or flashes a loading state.
      startTransition(() => router.refresh());
      return true;
    },
    [router, toast],
  );

  return { run, pending };
}

/** `redirect()` in a server action surfaces to the caller as a rejection. */
export function isRedirect(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    typeof error.digest === 'string' &&
    error.digest.startsWith('NEXT_REDIRECT')
  );
}

/** Build FormData from a flat record — the shape every action already parses. */
export function formDataOf(
  fields: Record<string, string | number | boolean | null | undefined>,
): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === null || value === undefined) continue;
    data.set(key, typeof value === 'boolean' ? (value ? 'on' : '') : String(value));
  }
  return data;
}
