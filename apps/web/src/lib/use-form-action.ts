'use client';

import { useActionState } from 'react';
import type { ActionState } from './action-state';

/**
 * `useActionState` for `<form action={…}>` submissions. Use this instead of
 * calling `useActionState` directly with a server action.
 *
 * React bails out of the re-render when an action returns a state equal to the
 * one already held, and these actions legitimately return the same shape every
 * time (`{ ok: true }`). On the second identical result the bail-out means
 * `pending` never flips back to false: the mutation lands in the database, the
 * button stays on its busy label ("Posting…"), and the form can never be
 * submitted again.
 *
 * Stamping a monotonic `nonce` on each result keeps every state distinct, so the
 * re-render always happens and `pending` always clears.
 *
 * Not to be confused with `useAction` in `./use-action`, which is the imperative
 * path for non-form interactions (drag, toggle, select).
 */
export function useFormAction(
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>,
  initial: ActionState = {},
): [ActionState, (formData: FormData) => void, boolean] {
  return useActionState(async (prev: ActionState, formData: FormData) => {
    const result = await action(prev, formData);
    return { ...result, nonce: (prev.nonce ?? 0) + 1 };
  }, initial);
}
