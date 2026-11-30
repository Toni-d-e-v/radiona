'use client';

import { useState } from 'react';
import { Clock, Plus, X } from 'lucide-react';
import {
  CURRENCIES,
  computeTotals,
  formatMoney,
  lineAmountCents,
  parseDuration,
  timeLineAmountCents,
} from '@radiona/shared';
import { createInvoiceAction } from '@/server/invoice-actions';
import { Button, Checkbox, Field, FormMessage, Input, Select, Textarea } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { cn } from '@/lib/cn';
import { formatDay, formatMinutes } from '@/lib/status';
import { useFormAction } from '@/lib/use-form-action';

interface Line {
  key: number;
  description: string;
  quantity: string;
  unit: string;
  /** Set on a fixed-hours line: the project and the hours as typed ("20", "1:30"). */
  hours?: { projectId: string; text: string };
}

const blank = (key: number): Line => ({ key, description: '', quantity: '1', unit: '' });

/** Hours typed on a fixed-hours line, as the invoice quantity; null when unreadable. */
function hoursQuantity(text: string): number | null {
  const minutes = parseDuration(text);
  return minutes === null || minutes <= 0 ? null : Number((minutes / 60).toFixed(2));
}

/** The quantity a line bills, whichever kind it is. */
function lineQuantity(line: Line): number {
  return line.hours ? (hoursQuantity(line.hours.text) ?? 0) : Number(line.quantity) || 0;
}

const priceText = (cents: number | null): string => (cents ? (cents / 100).toFixed(2) : '');

/** First day of the month `offset` months from now. */
function monthStart(offset: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
}

const ymd = (date: Date): string => date.toISOString().slice(0, 10);

const PERIODS: { label: string; range: () => { from: string; to: string } }[] = [
  { label: 'All unbilled', range: () => ({ from: '', to: '' }) },
  { label: 'Last 7 days', range: () => ({ from: isoDay(-6), to: isoDay(0) }) },
  { label: 'This month', range: () => ({ from: ymd(monthStart(0)), to: isoDay(0) }) },
  {
    label: 'Last month',
    range: () => ({
      from: ymd(monthStart(-1)),
      to: ymd(new Date(monthStart(0).getTime() - 86_400_000)),
    }),
  },
];

function isoDay(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

/** Unbilled time, as the dialog needs it. `day` is yyyy-mm-dd. */
export interface BillableEntry {
  id: string;
  clientId: string;
  projectId: string;
  projectName: string;
  description: string | null;
  userName: string;
  minutes: number;
  day: string;
  rateCents: number | null;
}

/** A project that fixed hours can be billed on, with the rate its time gets. */
export interface ProjectRate {
  id: string;
  clientId: string;
  name: string;
  rateCents: number | null;
}

export interface NewInvoiceProps {
  clients: { id: string; name: string }[];
  currency: string;
  entries: BillableEntry[];
  /** For billing a fixed number of hours. */
  projectRates?: ProjectRate[];
  /** Defaults from invoice settings. */
  taxPercent?: string;
  dueDays?: number;
  /** Opens on this client and project. */
  clientId?: string;
  projectId?: string;
}

function NewInvoiceForm({
  clients,
  currency,
  entries,
  projectRates = [],
  taxPercent = '0',
  dueDays = 14,
  ...preset
}: NewInvoiceProps) {
  const [state, form, pending] = useFormAction(createInvoiceAction);
  const firstClient = preset.clientId ?? clients[0]?.id ?? '';
  const hasTime = (clientId: string): boolean => entries.some((e) => e.clientId === clientId);
  // Controlled, because React resets uncontrolled fields when a submit is rejected
  // and losing every typed line to one bad price would be cruel.
  const [lines, setLines] = useState<Line[]>(hasTime(firstClient) ? [] : [blank(0)]);
  const [head, setHead] = useState({
    clientId: firstClient,
    currency,
    issueDate: isoDay(0),
    dueDate: isoDay(dueDays),
    tax: taxPercent,
    notes: '',
  });
  const [scope, setScope] = useState({ projectId: preset.projectId ?? '', from: '', to: '' });
  const [skipped, setSkipped] = useState<Set<string>>(new Set());

  const set = (patch: Partial<typeof head>) => setHead((current) => ({ ...current, ...patch }));
  const setLine = (key: number, patch: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  function chooseClient(clientId: string): void {
    set({ clientId });
    setScope((current) => ({ ...current, projectId: '' }));
    setSkipped(new Set());
    setLines((current) => {
      // Fixed hours belong to the old client's projects.
      const typed = current.filter((line) => !line.hours && (line.description || line.unit));
      return typed.length > 0 || hasTime(clientId) ? typed : [blank(0)];
    });
  }

  const clientProjects = projectRates.filter((project) => project.clientId === head.clientId);
  const nextKey = (current: Line[]): number => Math.max(-1, ...current.map((line) => line.key)) + 1;

  function addHours(): void {
    const project =
      clientProjects.find((p) => p.id === scope.projectId) ?? clientProjects[0] ?? null;
    if (!project) return;
    setLines((current) => [
      // An untouched blank line is replaced rather than left to fail validation.
      ...current.filter((line) => line.hours || line.description || line.unit),
      {
        key: nextKey(current),
        description: project.name,
        quantity: '',
        unit: priceText(project.rateCents),
        hours: { projectId: project.id, text: '' },
      },
    ]);
  }

  function chooseHoursProject(line: Line, projectId: string): void {
    const project = clientProjects.find((p) => p.id === projectId);
    if (!project || !line.hours) return;
    const previous = clientProjects.find((p) => p.id === line.hours?.projectId);
    setLine(line.key, {
      hours: { ...line.hours, projectId },
      // Follow the project unless the text or price was changed by hand.
      description:
        !previous || line.description === previous.name ? project.name : line.description,
      unit:
        !previous || line.unit === priceText(previous.rateCents)
          ? priceText(project.rateCents)
          : line.unit,
    });
  }

  const ofClient = entries.filter((entry) => entry.clientId === head.clientId);
  const projects = [...new Map(ofClient.map((e) => [e.projectId, e.projectName]))];
  const inScope = ofClient.filter(
    (entry) =>
      (!scope.projectId || entry.projectId === scope.projectId) &&
      (!scope.from || entry.day >= scope.from) &&
      (!scope.to || entry.day <= scope.to),
  );
  const billed = inScope.filter((entry) => entry.rateCents && !skipped.has(entry.id));
  const billedMinutes = billed.reduce((sum, entry) => sum + entry.minutes, 0);
  const unrated = inScope.filter((entry) => !entry.rateCents).length;

  // Same math the server uses, so the preview can't disagree with the invoice.
  const totals = computeTotals(
    [
      ...billed.map((entry) => timeLineAmountCents(entry.minutes, entry.rateCents ?? 0)),
      ...lines.map((line) =>
        lineAmountCents(lineQuantity(line), Math.round((Number(line.unit) || 0) * 100)),
      ),
    ],
    Number(head.tax) || 0,
  );

  return (
    <form {...form} className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Client">
          <Select
            name="clientId"
            value={head.clientId}
            onChange={(event) => chooseClient(event.target.value)}
          >
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Currency">
          <Select
            name="currency"
            value={head.currency}
            onChange={(event) => set({ currency: event.target.value })}
          >
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </Select>
        </Field>
        <Field label="Issue date">
          <Input
            name="issueDate"
            type="date"
            required
            value={head.issueDate}
            onChange={(event) => set({ issueDate: event.target.value })}
          />
        </Field>
        <Field label="Due date">
          <Input
            name="dueDate"
            type="date"
            required
            value={head.dueDate}
            onChange={(event) => set({ dueDate: event.target.value })}
          />
        </Field>
      </div>

      {billed.map((entry) => (
        <input key={entry.id} type="hidden" name="entryIds" value={entry.id} />
      ))}

      {ofClient.length > 0 ? (
        <fieldset className="flex min-w-0 flex-col gap-3 rounded-lg border border-line p-3">
          <legend className="px-1 text-ui font-semibold text-ink">Tracked time</legend>
          <div className="flex flex-wrap gap-1.5">
            {PERIODS.map((period) => {
              const range = period.range();
              const active = range.from === scope.from && range.to === scope.to;
              return (
                <button
                  key={period.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setScope((current) => ({ ...current, ...range }))}
                  className={cn(
                    'h-7 rounded border px-2 text-meta transition-colors',
                    active
                      ? 'border-accent/40 bg-accent-weak font-medium text-ink'
                      : 'border-line-strong text-ink-muted hover:text-ink',
                  )}
                >
                  {period.label}
                </button>
              );
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Project">
              <Select
                value={scope.projectId}
                onChange={(event) =>
                  setScope((current) => ({ ...current, projectId: event.target.value }))
                }
              >
                <option value="">All projects</option>
                {projects.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Time from">
              <Input
                type="date"
                value={scope.from}
                onChange={(event) =>
                  setScope((current) => ({ ...current, from: event.target.value }))
                }
              />
            </Field>
            <Field label="Time to">
              <Input
                type="date"
                value={scope.to}
                onChange={(event) =>
                  setScope((current) => ({ ...current, to: event.target.value }))
                }
              />
            </Field>
          </div>

          {inScope.length === 0 ? (
            <p className="text-ui text-ink-muted">No unbilled time in this period.</p>
          ) : (
            <>
              <ul className="max-h-56 divide-y divide-line overflow-y-auto rounded border border-line">
                {inScope.map((entry) => (
                  <li key={entry.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-ui hover:bg-surface-sunken">
                      <Checkbox
                        className="shrink-0"
                        disabled={!entry.rateCents}
                        checked={Boolean(entry.rateCents) && !skipped.has(entry.id)}
                        onChange={() =>
                          setSkipped((current) => {
                            const next = new Set(current);
                            if (!next.delete(entry.id)) next.add(entry.id);
                            return next;
                          })
                        }
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-ink">
                          {entry.description || 'No description'}
                        </span>
                        <span className="block truncate text-meta text-ink-muted">
                          {[
                            formatDay(entry.day),
                            scope.projectId ? null : entry.projectName,
                            entry.userName,
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      </span>
                      <span className="shrink-0 text-right tabular">
                        <span className="block text-ink">
                          {entry.rateCents ? (
                            formatMoney(
                              timeLineAmountCents(entry.minutes, entry.rateCents),
                              head.currency,
                            )
                          ) : (
                            <span className="text-warn">No rate</span>
                          )}
                        </span>
                        <span className="block text-meta text-ink-muted">
                          {formatMinutes(entry.minutes)}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="text-meta text-ink-muted">
                Billing {formatMinutes(billedMinutes)} in {billed.length}{' '}
                {billed.length === 1 ? 'entry' : 'entries'}.
                {unrated > 0
                  ? ` ${unrated} without a rate left out. Set a default rate in Settings to include ${unrated === 1 ? 'it' : 'them'}.`
                  : null}
                {head.currency !== currency
                  ? ` Rates are used as ${head.currency} amounts, without conversion.`
                  : null}
              </p>
            </>
          )}
        </fieldset>
      ) : null}

      {lines.map((line, index) => (
        <div
          key={line.key}
          className="grid grid-cols-[4.5rem_1fr_2rem] items-end gap-2 sm:grid-cols-[1fr_4.5rem_7rem_2rem]"
        >
          <Field
            label={index === 0 ? 'Description' : undefined}
            className="col-span-3 sm:col-span-1"
          >
            <Input
              name="lineDescription"
              aria-label="Line description"
              required
              value={line.description}
              onChange={(event) => setLine(line.key, { description: event.target.value })}
            />
          </Field>
          {line.hours ? (
            <Field label={index === 0 ? 'Qty' : undefined}>
              <input
                type="hidden"
                name="lineQuantity"
                value={String(hoursQuantity(line.hours.text) ?? '')}
              />
              <Input
                aria-label="Hours"
                placeholder="Hours"
                required
                value={line.hours.text}
                aria-invalid={line.hours.text !== '' && hoursQuantity(line.hours.text) === null}
                onChange={(event) =>
                  line.hours &&
                  setLine(line.key, { hours: { ...line.hours, text: event.target.value } })
                }
              />
            </Field>
          ) : (
            <Field label={index === 0 ? 'Qty' : undefined}>
              <Input
                name="lineQuantity"
                aria-label="Line quantity"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={line.quantity}
                onChange={(event) => setLine(line.key, { quantity: event.target.value })}
              />
            </Field>
          )}
          <Field label={index === 0 ? (line.hours ? 'Price / h' : 'Price') : undefined}>
            <Input
              name="lineUnit"
              aria-label="Line price"
              type="number"
              min="0"
              step="0.01"
              required
              value={line.unit}
              onChange={(event) => setLine(line.key, { unit: event.target.value })}
            />
          </Field>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Remove line"
            disabled={lines.length === 1 && billed.length === 0}
            onClick={() => setLines((current) => current.filter((l) => l.key !== line.key))}
          >
            <X />
          </Button>
          {line.hours ? (
            <p className="col-span-3 -mt-1 flex flex-wrap items-center gap-2 text-meta text-ink-muted sm:col-span-4">
              <Clock className="size-3.5" aria-hidden />
              Fixed hours
              {clientProjects.length > 1 ? (
                <>
                  {' on '}
                  <Select
                    aria-label="Project for these hours"
                    className="h-7 w-auto py-0 text-meta"
                    value={line.hours.projectId}
                    onChange={(event) => chooseHoursProject(line, event.target.value)}
                  >
                    {clientProjects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </Select>
                </>
              ) : null}
              {hoursQuantity(line.hours.text) !== null
                ? ` · ${hoursQuantity(line.hours.text)} h`
                : ' · type hours like 20, 7.5 or 1:30'}
              {line.unit ? null : ' · no rate set, type a price per hour'}
            </p>
          ) : null}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => setLines((current) => [...current, blank(nextKey(current))])}
        >
          <Plus />
          Add line
        </Button>
        {clientProjects.length > 0 ? (
          <Button type="button" size="sm" variant="ghost" onClick={addHours}>
            <Clock />
            Add hours
          </Button>
        ) : null}
      </div>

      <Field label="Tax %" className="w-24">
        <Input
          name="tax"
          type="number"
          min="0"
          max="100"
          step="0.01"
          value={head.tax}
          onChange={(event) => set({ tax: event.target.value })}
        />
      </Field>
      <Field label="Notes">
        <Textarea
          name="notes"
          rows={2}
          value={head.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </Field>
      <FormMessage error={state.error} />
      <div className="sticky -bottom-4 -mx-4 -mb-4 flex items-center justify-between gap-3 border-t border-line bg-surface-raised px-4 py-3">
        <p className="text-ui text-ink-muted">
          Total with tax{' '}
          <span className="ml-1 tabular text-h3 text-ink">
            {formatMoney(totals.totalCents, head.currency)}
          </span>
        </p>
        <Button
          type="submit"
          variant="primary"
          disabled={pending || billed.length + lines.length === 0}
        >
          {pending ? 'Creating…' : 'Create draft'}
        </Button>
      </div>
    </form>
  );
}

export function NewInvoiceButton({
  label = 'New invoice',
  variant = 'primary',
  size = 'md',
  ariaLabel,
  ...props
}: NewInvoiceProps & {
  label?: string;
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md';
  ariaLabel?: string;
}) {
  return (
    <FormDialog
      label={label}
      ariaLabel={ariaLabel}
      variant={variant}
      size={size}
      icon={<Plus />}
      title="New invoice"
      className="w-[min(42rem,calc(100vw-2rem))]"
    >
      {() => <NewInvoiceForm {...props} />}
    </FormDialog>
  );
}
