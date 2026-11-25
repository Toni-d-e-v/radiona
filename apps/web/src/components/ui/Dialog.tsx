'use client';

import * as Ariakit from '@ariakit/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Modal dialog with focus trap + escape handling from Ariakit. */
export function Dialog({
  trigger,
  title,
  description,
  children,
  className,
}: {
  trigger: React.ReactElement;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Ariakit.DialogProvider>
      <Ariakit.DialogDisclosure render={trigger} />
      <Ariakit.Dialog
        backdrop={<div className="fixed inset-0 z-40 animate-fade-in bg-scrim/60" />}
        className={cn(
          'fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] flex-col w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2',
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
        <div className="min-h-0 overflow-y-auto p-4">{children}</div>
      </Ariakit.Dialog>
    </Ariakit.DialogProvider>
  );
}
