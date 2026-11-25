'use client';

import { useCallback, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Check, ChevronDown, X } from 'lucide-react';
import { Menu, MenuItem, MenuLabel } from './Menu';
import { cn } from '@/lib/cn';

export interface FilterOption {
  value: string;
  label: string;
}

/** Read/write one search param without disturbing the others. */
function useParamState(): {
  get: (key: string) => string | undefined;
  set: (key: string, value: string | null) => void;
  clear: (keys: string[]) => void;
  pending: boolean;
} {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const commit = useCallback(
    (next: URLSearchParams) => {
      const query = next.toString();
      startTransition(() => {
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      });
    },
    [router, pathname],
  );

  return {
    get: (key) => searchParams.get(key) ?? undefined,
    set: (key, value) => {
      const next = new URLSearchParams(searchParams.toString());
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
      commit(next);
    },
    clear: (keys) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const key of keys) next.delete(key);
      commit(next);
    },
    pending,
  };
}

/**
 * A filter that applies the moment you choose.
 *
 * The previous pattern was a row of `<select>`s behind an "Apply" submit — three
 * clicks and a full page navigation to answer "what's assigned to me". Filters
 * are a way of looking, not a form to fill in: each choice writes a search param
 * inside a transition, so the URL stays shareable and the list never blanks out.
 */
export function FilterSelect({
  label,
  param,
  options,
  anyLabel = 'Any',
}: {
  label: string;
  param: string;
  options: FilterOption[];
  anyLabel?: string;
}) {
  const state = useParamState();
  const current = state.get(param);
  const selected = options.find((option) => option.value === current);

  return (
    <Menu
      placement="bottom-start"
      trigger={
        <button
          type="button"
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded border px-2 text-ui transition-colors',
            selected
              ? 'border-accent/40 bg-accent-weak text-ink'
              : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink',
          )}
        >
          <span className="text-ink-subtle">{label}</span>
          <span className="font-medium">{selected?.label ?? anyLabel}</span>
          <ChevronDown className="size-3 shrink-0 text-ink-subtle" aria-hidden />
        </button>
      }
    >
      <MenuLabel>{label}</MenuLabel>
      <MenuItem onClick={() => state.set(param, null)}>
        <span className="flex-1">{anyLabel}</span>
        {!selected ? <Check className="size-3.5 text-accent" aria-hidden /> : null}
      </MenuItem>
      {options.map((option) => (
        <MenuItem key={option.value} onClick={() => state.set(param, option.value)}>
          <span className="flex-1 truncate">{option.label}</span>
          {option.value === current ? (
            <Check className="size-3.5 text-accent" aria-hidden />
          ) : null}
        </MenuItem>
      ))}
    </Menu>
  );
}

/**
 * Holds the filter controls and — when anything is active — a count and one
 * Clear. Active state is visible without reading each control.
 */
export function FilterBar({
  params,
  resultCount,
  totalCount,
  children,
}: {
  /** Params this bar owns, so Clear resets exactly these. */
  params: string[];
  resultCount?: number;
  totalCount?: number;
  children: React.ReactNode;
}) {
  const state = useParamState();
  const active = params.filter((param) => state.get(param));
  const filtered = active.length > 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}

      {filtered ? (
        <>
          <span
            aria-live="polite"
            className="text-meta text-ink-muted"
          >
            {resultCount !== undefined && totalCount !== undefined
              ? `${resultCount} of ${totalCount}`
              : `${active.length} filter${active.length === 1 ? '' : 's'}`}
          </span>
          <button
            type="button"
            onClick={() => state.clear(params)}
            className="inline-flex h-7 items-center gap-1 rounded px-1.5 text-ui text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            <X className="size-3.5" aria-hidden />
            Clear
          </button>
        </>
      ) : null}
    </div>
  );
}
