'use client';

import * as Ariakit from '@ariakit/react';
import { useState } from 'react';
import type { ActionState } from '@/lib/action-state';
import { formDataOf, useAction } from '@/lib/use-action';
import { Button } from './Button';
import type { ConfirmSpec } from './ConfirmDialog';
import { Input } from './Field';
import { MenuItem } from './Menu';

/**
 * A menu item that runs a server action.
 *
 * Wrapping a `<form>` in a menu item only worked with a mouse: pressing Enter
 * activates the menu item, not the submit button inside it.
 */
export function ActionMenuItem({
  action,
  fields,
  confirm,
  className,
  children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  fields: Record<string, string>;
  confirm?: ConfirmSpec;
  className?: string;
  children: React.ReactNode;
}) {
  const { run } = useAction();
  const dialog = Ariakit.useDialogStore();
  const [typed, setTyped] = useState('');
  const armed = !confirm?.typeToConfirm || typed.trim() === confirm.typeToConfirm;

  function commit(): void {
    if (!armed) return;
    setTyped('');
    dialog.hide();
    void run(() => action({}, formDataOf(fields)));
  }

  return (
    <>
      <MenuItem className={className} onClick={() => (confirm ? dialog.show() : commit())}>
        {children}
      </MenuItem>
      {confirm ? (
        <Ariakit.Dialog
          store={dialog}
          backdrop={
            <div className="fixed inset-0 z-40 animate-fade-in bg-ink/25 backdrop-blur-[1px]" />
          }
          className="fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 animate-pop-in rounded-lg border border-line bg-surface-raised p-4 shadow-pop"
        >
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
                // The menu's typeahead must not swallow these keys.
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.key === 'Enter') commit();
                }}
                className="mt-1.5"
              />
            </label>
          ) : null}
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" onClick={() => dialog.hide()}>
              Cancel
            </Button>
            <Button
              type="button"
              variant={confirm.tone === 'default' ? 'primary' : 'destructive'}
              disabled={!armed}
              autoFocus={!confirm.typeToConfirm}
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
