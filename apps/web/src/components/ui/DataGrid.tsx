'use client';

import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { Checkbox } from './Field';
import { Skeleton } from './Skeleton';
import { cn } from '@/lib/cn';

export interface Column<T> {
  /** Stable key; also the sort key when `sortable`. */
  key: string;
  header: string;
  /** Cell contents. Interactive editors are allowed and encouraged. */
  cell: (row: T) => React.ReactNode;
  /** Shown under the primary field in the mobile card layout. */
  mobile?: 'primary' | 'meta' | 'hide';
  align?: 'left' | 'right';
  width?: string;
  sortable?: boolean;
  /** Hide below this breakpoint on desktop-ish widths. */
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl';
}

const HIDE_BELOW = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
} as const;

/**
 * The app's one table.
 *
 * It exists because the same entity was previously rendered three different ways
 * — a read-only table, a second read-only table, and a stack of per-row edit
 * forms with Save buttons. Permission now changes what a *cell* lets you do, not
 * what the page looks like: readers and writers see the same grid.
 *
 * Rows are clickable (opening a detail panel) while cells stay independently
 * interactive, so inline editing never fights row activation.
 */
export function DataGrid<T>({
  rows,
  columns,
  rowKey,
  rowLabel,
  onRowClick,
  selection,
  onSelectionChange,
  sort,
  onSortChange,
  empty,
  loading = false,
  caption,
  className,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Names a row for its checkbox. */
  rowLabel?: (row: T) => string;
  onRowClick?: (row: T) => void;
  /** Presence of a Set turns selection on. */
  selection?: Set<string>;
  onSelectionChange?: (next: Set<string>) => void;
  sort?: { key: string; direction: 'asc' | 'desc' };
  onSortChange?: (next: { key: string; direction: 'asc' | 'desc' }) => void;
  empty?: React.ReactNode;
  loading?: boolean;
  /** Describes the table for assistive tech; visually hidden. */
  caption: string;
  className?: string;
}) {
  const gridId = useId();
  const [focusedRow, setFocusedRow] = useState<string | null>(null);
  const selectable = Boolean(selection && onSelectionChange);

  if (loading) {
    return (
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex flex-col gap-px">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 px-3 py-2.5">
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="hidden h-4 w-16 sm:block" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (rows.length === 0) {
    return <>{empty}</>;
  }

  const allSelected = selectable && rows.every((row) => selection!.has(rowKey(row)));

  function toggleAll(): void {
    if (!selectable) return;
    onSelectionChange!(allSelected ? new Set() : new Set(rows.map(rowKey)));
  }

  function toggleRow(id: string): void {
    if (!selectable) return;
    const next = new Set(selection!);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange!(next);
  }

  function headerFor(column: Column<T>): React.ReactNode {
    if (!column.sortable || !onSortChange) return column.header;
    const active = sort?.key === column.key;
    const direction = active ? sort!.direction : undefined;
    const Icon = !active ? ChevronsUpDown : direction === 'asc' ? ArrowUp : ArrowDown;

    return (
      <button
        type="button"
        onClick={() =>
          onSortChange({
            key: column.key,
            direction: active && direction === 'asc' ? 'desc' : 'asc',
          })
        }
        className={cn(
          'group inline-flex items-center gap-1 rounded transition-colors hover:text-ink',
          active && 'text-ink',
        )}
      >
        {column.header}
        <Icon
          className={cn(
            'size-3 transition-opacity',
            active ? 'opacity-100' : 'opacity-0 group-hover:opacity-60',
          )}
          aria-hidden
        />
        <span className="sr-only">
          {active
            ? `sorted ${direction === 'asc' ? 'ascending' : 'descending'}`
            : 'not sorted, activate to sort'}
        </span>
      </button>
    );
  }

  return (
    <>
      {/* Desktop: a real table, so columns align and screen readers get structure. */}
      <div
        className={cn(
          'hidden overflow-x-auto rounded-lg border border-line bg-surface sm:block',
          className,
        )}
      >
        <table className="w-full border-collapse text-ui" aria-describedby={`${gridId}-caption`}>
          <caption id={`${gridId}-caption`} className="sr-only">
            {caption}
          </caption>
          <thead>
            <tr className="border-b border-line">
              {selectable ? (
                <th scope="col" className="w-8 px-3 py-2">
                  <Checkbox
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label={allSelected ? 'Clear selection' : 'Select all rows'}
                  />
                </th>
              ) : null}
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  style={column.width ? { width: column.width } : undefined}
                  aria-sort={
                    sort?.key === column.key
                      ? sort.direction === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : column.sortable
                        ? 'none'
                        : undefined
                  }
                  className={cn(
                    'whitespace-nowrap px-3 py-2.5 text-label text-ink-subtle',
                    column.align === 'right' ? 'text-right' : 'text-left',
                    column.hideBelow ? HIDE_BELOW[column.hideBelow] : null,
                  )}
                >
                  {headerFor(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const id = rowKey(row);
              const selected = selectable && selection!.has(id);
              return (
                <tr
                  key={id}
                  onFocus={() => setFocusedRow(id)}
                  className={cn(
                    'border-b border-line transition-colors last:border-b-0',
                    selected ? 'bg-accent-weak/40' : 'hover:bg-surface-sunken',
                    focusedRow === id && 'bg-surface-sunken',
                  )}
                >
                  {selectable ? (
                    <td className="px-3 py-2">
                      <Checkbox
                        checked={selected}
                        onChange={() => toggleRow(id)}
                        aria-label={rowLabel ? `Select ${rowLabel(row)}` : 'Select row'}
                      />
                    </td>
                  ) : null}
                  {columns.map((column, index) => {
                    const content = column.cell(row);
                    // Only the first column activates the row, so clicking an
                    // inline editor in any other cell can't also open the panel.
                    const activates = index === 0 && onRowClick;
                    return (
                      <td
                        key={column.key}
                        className={cn(
                          'px-3 py-2 align-middle text-ink',
                          // The primary column takes the slack and truncates; the
                          // rest keep their natural width and never wrap.
                          index === 0 ? 'w-full max-w-0' : 'whitespace-nowrap',
                          column.align === 'right' ? 'text-right' : 'text-left',
                          column.hideBelow ? HIDE_BELOW[column.hideBelow] : null,
                        )}
                      >
                        {activates ? (
                          <button
                            type="button"
                            onClick={() => onRowClick(row)}
                            className="block w-full truncate text-left hover:text-accent-ink"
                          >
                            {content}
                          </button>
                        ) : (
                          content
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile: the same data as cards. A 7-column table on a phone is unusable. */}
      <ul className={cn('flex flex-col gap-2 sm:hidden', className)}>
        {rows.map((row) => {
          const id = rowKey(row);
          const primary = columns.find((column) => column.mobile === 'primary') ?? columns[0]!;
          const metas = columns.filter((column) => column.mobile === 'meta');
          return (
            <li key={id} className="rounded-lg border border-line bg-surface p-3">
              {onRowClick ? (
                <button
                  type="button"
                  onClick={() => onRowClick(row)}
                  className="block w-full text-left text-ui font-medium text-ink [overflow-wrap:anywhere] [&_*]:whitespace-normal"
                >
                  {primary.cell(row)}
                </button>
              ) : (
                <div className="text-ui font-medium text-ink">{primary.cell(row)}</div>
              )}
              {metas.length > 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {metas.map((column) => (
                    <span key={column.key}>{column.cell(row)}</span>
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}
