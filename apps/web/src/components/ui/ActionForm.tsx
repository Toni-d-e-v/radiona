'use client';

import { useFormAction } from '@/lib/use-form-action';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as Ariakit from '@ariakit/react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { Input } from './Field';
import { useToast } from './Toast';
import type { ConfirmSpec } from './ConfirmDialog';
import type { ActionState } from '@/lib/action-state';
import { cn } from '@/lib/cn';

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * A form whose outcome is always visible.
 *
 * Both failure and success now surface as a toast rather than an inline red line
 * that the user may have scrolled past, and destructive submits are gated by a
 * real dialog instead of `window.confirm`.
 */
export function ActionForm({
  action,
  children,
  className,
  confirm,
  /** Suppress the success toast for high-frequency, self-evident actions. */
  quiet = false,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  confirm?: ConfirmSpec;
  quiet?: boolean;
}) {
  const [state, form, pending] = useFormAction(action);
  const router = useRouter();
  const toast = useToast();
  const reported = useRef<ActionState | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const dialog = Ariakit.useDialogStore();
  // Set for exactly one submit so the gate lets the confirmed submission pass.
  const confirmed = useRef(false);
  const [typed, setTyped] = useState('');
  const armed = !confirm?.typeToConfirm || typed.trim() === confirm.typeToConfirm;

  function commit(): void {
    if (!armed) return;
    confirmed.current = true;
    setTyped('');
    dialog.hide();
    formRef.current?.requestSubmit();
  }

  useEffect(() => {
    if (reported.current === state) return;
    reported.current = state;

    if (state.error) {
      toast.error(state.error);
      return;
    }
    if (!state.ok || state.redirected) return;

    if (state.message && !quiet) toast.ok(state.message);
    // Reconcile after the mutation regardless of how revalidatePath matched.
    // Deferred for the same reason as in `useRefreshOnSuccess`.
    window.setTimeout(() => router.refresh(), 0);
  }, [state, router, toast, quiet]);

  return (
    <>
      <form
        ref={formRef}
        {...form}
        className={className}
        onSubmitCapture={(event) => {
          if (!confirm) return;
          if (confirmed.current) {
            confirmed.current = false;
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          dialog.show();
        }}
      >
        {/* No double submits, and the button visibly rests while it works. */}
        <fieldset disabled={pending} className="contents">
          {children}
        </fieldset>
      </form>

      {confirm ? (
        <Ariakit.Dialog
          store={dialog}
          backdrop={<div className="fixed inset-0 z-40 animate-fade-in bg-scrim/60" />}
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2',
            'animate-pop-in rounded-lg border border-line bg-surface-raised p-4 shadow-pop',
          )}
        >
          <div className="flex gap-3">
            <span
              className={cn(
                'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full',
                confirm.tone === 'default'
                  ? 'bg-accent-weak text-accent-ink'
                  : 'bg-danger/15 text-danger',
              )}
            >
              <AlertTriangle className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <Ariakit.DialogHeading className="text-h3 text-ink">
                {confirm.title}
              </Ariakit.DialogHeading>
              {confirm.body ? <p className="mt-1 text-ui text-ink-muted">{confirm.body}</p> : null}
              {confirm.typeToConfirm ? (
                <label className="mt-3 block">
                  <span className="text-meta text-ink-muted">
                    Type <span className="font-semibold text-ink">{confirm.typeToConfirm}</span> to
                    confirm
                  </span>
                  <Input
                    value={typed}
                    autoFocus
                    onChange={(event) => setTyped(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter') return;
                      event.preventDefault();
                      commit();
                    }}
                    className="mt-1.5"
                  />
                </label>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <Ariakit.DialogDismiss
              render={
                <Button type="button" variant="secondary">
                  Cancel
                </Button>
              }
            />
            <Button
              type="button"
              autoFocus={!confirm.typeToConfirm}
              variant={confirm.tone === 'default' ? 'primary' : 'destructive'}
              disabled={!armed}
              onClick={commit}
            >
              {confirm.confirmLabel ?? 'Confirm'}
            </Button>
          </div>
        </Ariakit.Dialog>
      ) : null}
    </>
  );
}
