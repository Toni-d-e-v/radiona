'use client';

import { Clock, Square } from 'lucide-react';
import { cn } from '@/lib';
import { Pointer, SceneFrame, useAnchors, useSceneTime } from './kit';

const LINES = [
  { what: 'Homepage design, 6.5 h at €60', cents: 39000 },
  { what: 'Mobile layouts, 4 h at €60', cents: 24000 },
  { what: 'Hosting, December', cents: 4000 },
];
const euro = (cents: number) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(cents / 100);

/** The timer stops, the hours become invoice lines, the invoice goes out and gets paid. */
export function MoneyScene() {
  const [t, root] = useSceneTime(12500, 11000);
  const stopped = t >= 1800;
  const shownLines = t < 3400 ? 0 : t < 4000 ? 1 : t < 4600 ? 2 : 3;
  const status = t < 7600 ? 'Draft' : t < 9400 ? 'Sent' : 'Paid';
  const { stage, anchor, at } = useAnchors([stopped, shownLines, status]);

  const subtotal = LINES.slice(0, shownLines).reduce((sum, line) => sum + line.cents, 0);
  const tax = Math.round(subtotal * 0.25);
  const seconds = stopped ? 2580 : 2520 + Math.floor(t / 1000) * 3;
  const pointer = t < 2600 ? at('stop') : at('send');

  const caption = !stopped
    ? 'The timer runs while Ana works on Mobile layouts.'
    : t < 5200
      ? 'Stop it, and the hours are waiting to be invoiced at the project’s rate.'
      : t < 7600
        ? 'Pick the client and the month: the invoice fills itself, tax included.'
        : status === 'Sent'
          ? 'Mark it sent; the PDF carries your details and logo.'
          : 'Paid. Those hours can never be billed twice.';

  return (
    <SceneFrame
      title="Website redesign / Time and invoices"
      rootRef={root}
      stageRef={stage}
      caption={caption}
    >
      <div className="grid h-full sm:grid-cols-[1fr_1.15fr]">
        <div className="p-5">
          <div
            className={cn(
              'flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13.5px] transition-colors',
              stopped ? 'bg-plaster-deep text-graphite-soft' : 'bg-marko-wash text-marko',
            )}
          >
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5" aria-hidden />
              Mobile layouts
            </span>
            <span className="flex items-center gap-2 font-mono tabular-nums">
              {Math.floor(seconds / 3600)}:
              {String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}:
              {String(seconds % 60).padStart(2, '0')}
              <span
                ref={anchor('stop')}
                className="grid size-5 place-items-center rounded bg-paper/80"
              >
                <Square className="size-2.5 fill-current" aria-hidden />
              </span>
            </span>
          </div>
          <ul className="mt-4 flex flex-col gap-2.5 text-[14px]">
            {stopped ? (
              <li className="flex animate-rise justify-between gap-3 font-medium">
                <span>Mobile layouts</span>
                <span className="tabular-nums">0h 43m</span>
              </li>
            ) : null}
            {[
              ['Homepage design', '6h 30m'],
              ['Mobile layouts', '3h 17m'],
              ['Client call', '0h 45m'],
            ].map(([what, time]) => (
              <li key={`${what}${time}`} className="flex justify-between gap-3">
                <span className="truncate">{what}</span>
                <span className="tabular-nums text-graphite-soft">{time}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-rule-soft bg-plaster/50 p-5 sm:border-l sm:border-t-0">
          <div className="rounded-lg border border-rule-soft bg-paper p-4 text-[13px] shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-[15px] font-semibold">INV-0042</span>
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-colors',
                  status === 'Draft' && 'bg-plaster-deep text-graphite-soft',
                  status === 'Sent' && 'bg-indigo-wash text-indigo-deep',
                  status === 'Paid' && 'bg-marko-wash text-marko',
                )}
              >
                {status}
              </span>
            </div>
            <p className="mt-0.5 text-graphite-faint">Acme Inc, due 14 Dec</p>
            <ul className="mt-3 flex min-h-[4.6rem] flex-col gap-1.5 border-t border-rule-soft pt-3">
              {LINES.slice(0, shownLines).map((line) => (
                <li key={line.what} className="flex animate-rise justify-between gap-2">
                  <span className="truncate">{line.what}</span>
                  <span className="tabular-nums">{euro(line.cents)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-col gap-1 border-t border-rule-soft pt-3 tabular-nums">
              <span className="flex justify-between text-graphite-soft">
                <span>Tax (25%)</span>
                <span>{euro(tax)}</span>
              </span>
              <span className="flex justify-between font-display text-[17px] font-semibold">
                <span>Total</span>
                <span>{euro(subtotal + tax)}</span>
              </span>
            </div>
          </div>
          <span
            ref={anchor('send')}
            className={cn(
              'mt-3 inline-flex rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-opacity',
              status === 'Draft' ? 'bg-indigo text-white' : 'bg-plaster-deep text-graphite-soft',
              shownLines < 3 && 'opacity-0',
            )}
          >
            {status === 'Draft'
              ? 'Mark as sent'
              : status === 'Sent'
                ? 'Mark as paid'
                : 'Download PDF'}
          </span>
        </div>
      </div>
      <Pointer
        to={pointer}
        who="ana"
        label="Ana"
        visible={(t > 700 && t < 2300) || (t > 6400 && t < 10000)}
        pressed={(t > 1600 && t < 1800) || (t > 7400 && t < 7600) || (t > 9200 && t < 9400)}
      />
    </SceneFrame>
  );
}
