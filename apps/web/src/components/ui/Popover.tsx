'use client';

import * as Ariakit from '@ariakit/react';
import { cn } from '@/lib/cn';

/**
 * A small panel anchored to a trigger — the right weight for editing one field.
 *
 * Editing a single cell should never cost a modal: a dialog steals focus from the
 * whole page, dims everything, and has to be dismissed before the next edit.
 */
export function Popover({
  trigger,
  children,
  label,
  className,
  placement = 'bottom-start',
}: {
  trigger: React.ReactElement;
  children: React.ReactNode;
  /** Accessible name for the panel. */
  label: string;
  className?: string;
  placement?: Ariakit.PopoverStoreProps['placement'];
}) {
  return (
    <Ariakit.PopoverProvider placement={placement}>
      <Ariakit.PopoverDisclosure render={trigger} />
      <Ariakit.Popover
        gutter={4}
        aria-label={label}
        className={cn(
          'z-50 min-w-48 animate-pop-in rounded-lg border border-line bg-surface-raised p-1 shadow-pop',
          className,
        )}
      >
        {children}
      </Ariakit.Popover>
    </Ariakit.PopoverProvider>
  );
}
