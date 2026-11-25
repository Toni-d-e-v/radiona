'use client';

import { useCallback, useRef, useState } from 'react';
import type { ActionState } from './action-state';
import { isRedirect } from './use-action';

export interface FormProps {
  /** Lets React replay a submit made before hydration. */
  action: (formData: FormData) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

/**
 * Form submissions: `const [state, form, pending] = useFormAction(action)`, then
 * `<form {...form}>`.
 *
 * Deliberately not `useActionState`. That ties the form's `pending` to the router
 * transition a server action starts, and when the action redirects or revalidates
 * the two can wait on each other: the write lands, but the button stays busy and
 * the redirect is never followed. Plain state can't deadlock, and because React
 * doesn't auto-reset the form, a rejected submit keeps what was typed.
 */
export function useFormAction(
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>,
): [ActionState, FormProps, boolean] {
  const [state, setState] = useState<ActionState>({});
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  const submit = useCallback(
    async (formData: FormData) => {
      if (busy.current) return;
      busy.current = true;
      setPending(true);
      try {
        setState(await action({}, formData));
      } catch (error) {
        setState(
          isRedirect(error)
            ? { ok: true, redirected: true }
            : { error: 'That didn’t save — check your connection and try again.' },
        );
      } finally {
        busy.current = false;
        setPending(false);
      }
    },
    [action],
  );

  const form: FormProps = {
    action: (formData) => void submit(formData),
    onSubmit: (event) => {
      event.preventDefault();
      const { submitter } = event.nativeEvent as SubmitEvent;
      void submit(new FormData(event.currentTarget, submitter));
    },
  };
  return [state, form, pending];
}
