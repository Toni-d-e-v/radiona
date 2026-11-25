'use client';

import * as Ariakit from '@ariakit/react';
import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { Input } from './Field';
import { cn } from '@/lib/cn';

export interface ConfirmSpec {
  title: string;
  /** What will happen, in plain language. Say the consequence, not "are you sure". */
  body?: string;
  confirmLabel?: string;
  /** Require typing this exact string. Reserve for irreversible, wide-blast actions. */
  typeToConfirm?: string;
  tone?: 'danger' | 'default';
}

/**
 * Replaces `window.confirm`, which is unstyled, unlabelled, impossible to test,
 * and renders outside the product entirely. This is the only confirmation
 * surface in the app.
 *
 * Wraps a trigger and calls `onConfirm` when the user commits. The trigger is
 * cloned by Ariakit, so it must be a single focusable element.
 */
export function ConfirmDialog({
  trigger,
  onConfirm,
  title,
  body,
  confirmLabel = 'Confirm',
  typeToConfirm,
  tone = 'danger',
}: ConfirmSpec & {
  trigger: React.ReactElement;
  onConfirm: () => void;
}) {
  const dialog = Ariakit.useDialogStore();
  const [typed, setTyped] = useState('');
  const armed = !typeToConfirm || typed.trim() === typeToConfirm;

  function commit(): void {
    if (!armed) return;
    dialog.hide();
    setTyped('');
    onConfirm();
  }

  return (
    <>
      <Ariakit.DialogDisclosure store={dialog} render={trigger} />
      <Ariakit.Dialog
        store={dialog}
        // Ariakit restores focus to the trigger on close, which `window.confirm`
        // could never do.
        backdrop={
          <div className="fixed inset-0 z-40 animate-fade-in bg-ink/25 backdrop-blur-[1px]" />
        }
        className={cn(
          'fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2',
          'animate-pop-in rounded-lg border border-line bg-surface-raised p-4 shadow-pop',
        )}
      >
        <div className="flex gap-3">
          <span
            className={cn(
              'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full',
              tone === 'danger' ? 'bg-danger/12 text-danger' : 'bg-accent-weak text-accent',
            )}
          >
            <AlertTriangle className="size-4" aria-hidden />
          </span>

          <div className="min-w-0 flex-1">
            <Ariakit.DialogHeading className="text-h3 text-ink">{title}</Ariakit.DialogHeading>
            {body ? <p className="mt-1 text-ui text-ink-muted">{body}</p> : null}

            {typeToConfirm ? (
              <label className="mt-3 block">
                <span className="text-meta text-ink-muted">
                  Type <span className="font-semibold text-ink">{typeToConfirm}</span> to confirm
                </span>
                <Input
                  value={typed}
                  autoFocus
                  onChange={(event) => setTyped(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      commit();
                    }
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
            variant={tone === 'danger' ? 'destructive' : 'primary'}
            disabled={!armed}
            autoFocus={!typeToConfirm}
            onClick={commit}
          >
            {confirmLabel}
          </Button>
        </div>
      </Ariakit.Dialog>
    </>
  );
}
