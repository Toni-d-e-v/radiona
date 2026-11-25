'use client';

import * as Ariakit from '@ariakit/react';
import { cn } from '@/lib/cn';

/** Accessible dropdown menu (focus management + keyboard nav from Ariakit). */
export function Menu({
  trigger,
  children,
  className,
  placement = 'bottom-end',
}: {
  trigger: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  placement?: Ariakit.MenuProviderProps['placement'];
}) {
  return (
    <Ariakit.MenuProvider placement={placement}>
      <Ariakit.MenuButton render={trigger as React.ReactElement} />
      <Ariakit.Menu
        gutter={6}
        className={cn(
          'z-50 min-w-44 animate-pop-in rounded-lg border border-line bg-surface-raised p-1 shadow-pop',
          className,
        )}
      >
        {children}
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

export function MenuItem({ className, ...props }: React.ComponentProps<typeof Ariakit.MenuItem>) {
  return (
    <Ariakit.MenuItem
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[0.8125rem] text-ink',
        'data-[active-item]:bg-surface-sunken [&_svg]:size-3.5 [&_svg]:text-ink-subtle',
        className,
      )}
      {...props}
    />
  );
}

export function MenuSeparator() {
  return <Ariakit.MenuSeparator className="my-1 border-t border-line" />;
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-2 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-ink-subtle">
      {children}
    </div>
  );
}
