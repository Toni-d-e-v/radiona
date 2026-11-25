'use client';

import * as Ariakit from '@ariakit/react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * A detail panel that opens over the list instead of navigating away from it.
 *
 * Open state lives in a search param, which buys three things a local `useState`
 * could not: the panel survives a refresh, it is linkable ("look at this task"),
 * and Back closes it. Scroll position and any filters in the list behind it are
 * untouched.
 *
 * On small viewports it becomes a full-height sheet, because a 30rem panel on a
 * 375px screen is just a modal with worse ergonomics.
 */
export function SlideOver({
  param,
  title,
  subtitle,
  children,
  footer,
  width = 'md',
}: {
  /** The search param that holds the open record's id, e.g. `task`. */
  param: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'md' | 'lg';
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function close(): void {
    const next = new URLSearchParams(searchParams.toString());
    next.delete(param);
    const query = next.toString();
    // `scroll: false` keeps the list exactly where the user left it.
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <Ariakit.Dialog
      open
      onClose={close}
      // Not modal on wide screens: the list stays readable and clickable beside
      // the panel, which is the whole point of a slide-over.
      modal={false}
      backdrop={
        <div
          onClick={close}
          className="fixed inset-0 z-40 animate-fade-in bg-ink/20 backdrop-blur-[1px] md:hidden"
        />
      }
      className={cn(
        'fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-surface shadow-pop',
        'animate-fade-in',
        width === 'lg' ? 'md:w-[34rem]' : 'md:w-[28rem]',
      )}
    >
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <Ariakit.DialogHeading className="truncate text-h3 text-ink">
            {title}
          </Ariakit.DialogHeading>
          {subtitle ? <div className="mt-0.5 text-meta text-ink-muted">{subtitle}</div> : null}
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close panel"
          className="shrink-0 rounded p-1 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>

      {footer ? <div className="border-t border-line px-4 py-3">{footer}</div> : null}
    </Ariakit.Dialog>
  );
}
