'use client';

import * as Ariakit from '@ariakit/react';
import { X } from 'lucide-react';
import { Button } from './Button';
import { cn } from '@/lib/cn';

/**
 * Creation and edit flows live in modals, never embedded permanently in a page.
 * The render-prop hands the form a `close` callback so it can dismiss itself
 * once the action succeeds.
 */
export function FormDialog({
  label,
  icon,
  title,
  description,
  variant = 'primary',
  size = 'md',
  className,
  ariaLabel,
  children,
}: {
  label: React.ReactNode;
  icon?: React.ReactNode;
  title: string;
  description?: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Accessible name for an icon-only trigger. */
  ariaLabel?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const dialog = Ariakit.useDialogStore();

  return (
    <>
      <Ariakit.DialogDisclosure
        store={dialog}
        render={
          <Button type="button" variant={variant} size={size} aria-label={ariaLabel}>
            {icon}
            {label}
          </Button>
        }
      />
      <Ariakit.Dialog
        store={dialog}
        // A reopened dialog starts clean instead of showing the last submit's state.
        unmountOnHide
        backdrop={<div className="fixed inset-0 z-40 animate-fade-in bg-scrim/60" />}
        className={cn(
          'fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] flex-col -translate-x-1/2 -translate-y-1/2',
          'animate-pop-in rounded-lg border border-line bg-surface-raised shadow-pop',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <Ariakit.DialogHeading className="font-display text-h3 font-semibold text-ink">
              {title}
            </Ariakit.DialogHeading>
            {description ? <p className="mt-0.5 text-xs text-ink-muted">{description}</p> : null}
          </div>
          <Ariakit.DialogDismiss
            className="rounded p-1 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
            aria-label="Close"
          >
            <X className="size-4" />
          </Ariakit.DialogDismiss>
        </div>
        <div className="min-h-0 overflow-y-auto p-4">{children(() => dialog.hide())}</div>
      </Ariakit.Dialog>
    </>
  );
}
