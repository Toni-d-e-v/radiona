'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FileText, MessageSquare, Play, Users } from 'lucide-react';
import { cn } from '@/lib';

/**
 * The hero: radiona at work rather than a screenshot of it. Ana writes, Marko
 * files a document away, the client answers from the portal, and the clock keeps
 * running into an invoice. One loop, paused when off screen, still for anyone
 * who asks for reduced motion.
 */

const TYPED = 'Homepage goes live on the 14th. Copy is final, photos arrive Friday.';

type Doc = { id: string; title: string; depth: number };

const BEFORE: Doc[] = [
  { id: 'brief', title: 'Project brief', depth: 0 },
  { id: 'launch', title: 'Launch plan', depth: 0 },
  { id: 'brand', title: 'Brand guidelines', depth: 0 },
  { id: 'logo', title: 'Logo files', depth: 1 },
  { id: 'notes', title: 'Meeting notes', depth: 0 },
  { id: 'press', title: 'Press kit', depth: 0 },
];
const AFTER: Doc[] = [
  BEFORE[0]!,
  BEFORE[1]!,
  BEFORE[2]!,
  BEFORE[3]!,
  { id: 'press', title: 'Press kit', depth: 1 },
  BEFORE[4]!,
];

interface Frame {
  typed: number;
  pointer: { row: string | null; x: number; dy: number; visible: boolean };
  grabbing: boolean;
  dropTarget: string | null;
  filed: boolean;
  comment: boolean;
  billed: boolean;
}

const START: Frame = {
  typed: 0,
  pointer: { row: 'notes', x: 70, dy: 40, visible: false },
  grabbing: false,
  dropTarget: null,
  filed: false,
  comment: false,
  billed: false,
};

const END: Frame = {
  typed: TYPED.length,
  pointer: { row: null, x: 0, dy: 0, visible: false },
  grabbing: false,
  dropTarget: null,
  filed: true,
  comment: true,
  billed: true,
};

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LiveWorkspace() {
  const reduced = useReducedMotion();
  const [frame, setFrame] = useState<Frame>(START);
  const [seconds, setSeconds] = useState(5047);
  const [onScreen, setOnScreen] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  const [rowTop, setRowTop] = useState<Record<string, number>>({});

  // Only animate while someone can see it.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) =>
      setOnScreen(entry?.isIntersecting ?? true),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !onScreen) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [reduced, onScreen]);

  // The loop: a list of timed steps, replayed.
  useEffect(() => {
    if (reduced) {
      setFrame(END);
      return;
    }
    if (!onScreen) return;
    const timers: number[] = [];
    const at = (ms: number, step: (f: Frame) => Frame) =>
      timers.push(window.setTimeout(() => setFrame(step), ms));

    const run = (): void => {
      setFrame(START);
      for (let i = 1; i <= TYPED.length; i += 1) at(500 + i * 48, (f) => ({ ...f, typed: i }));
      const typedBy = 500 + TYPED.length * 48;
      at(typedBy + 300, (f) => ({ ...f, pointer: { row: 'press', x: 64, dy: 0, visible: true } }));
      at(typedBy + 1200, (f) => ({ ...f, grabbing: true }));
      at(typedBy + 1500, (f) => ({
        ...f,
        dropTarget: 'brand',
        pointer: { row: 'brand', x: 84, dy: 0, visible: true },
      }));
      at(typedBy + 2600, (f) => ({
        ...f,
        grabbing: false,
        dropTarget: null,
        filed: true,
        pointer: { row: 'press', x: 112, dy: 8, visible: true },
      }));
      at(typedBy + 3300, (f) => ({ ...f, pointer: { ...f.pointer, visible: false } }));
      at(typedBy + 3700, (f) => ({ ...f, comment: true }));
      at(typedBy + 5600, (f) => ({ ...f, billed: true }));
      at(typedBy + 9800, () => START);
      timers.push(window.setTimeout(run, typedBy + 10200));
    };
    run();
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [reduced, onScreen]);

  const docs = frame.filed ? AFTER : BEFORE;

  // Where each row sits, so the pointer can travel to it.
  useLayoutEffect(() => {
    const next: Record<string, number> = {};
    for (const [id, el] of rows.current) next[id] = el.offsetTop + el.offsetHeight / 2;
    setRowTop(next);
  }, [frame.filed]);

  const pointerTop = frame.pointer.row ? (rowTop[frame.pointer.row] ?? 0) + frame.pointer.dy : 0;

  return (
    <div
      ref={root}
      className="relative overflow-hidden rounded-[14px] border border-rule bg-paper shadow-[0_1px_0_#fff_inset,0_30px_60px_-30px_rgba(28,31,37,0.35)]"
      role="img"
      aria-label="radiona in use: Ana writes the launch plan, Marko moves the press kit under brand guidelines, the client comments from the portal, and tracked time becomes ready to invoice."
    >
      {/* Window bar */}
      <div className="flex items-center gap-3 border-b border-rule-soft px-4 py-2.5 text-[13px]">
        <span className="flex items-center gap-1.5 font-medium">
          <span className="size-2 rotate-45 rounded-[1px] bg-indigo" aria-hidden />
          radiona
        </span>
        <span className="hidden truncate text-graphite-faint sm:block">
          Acme Inc / Website redesign
        </span>
        <span className="ml-auto flex items-center gap-1.5 rounded-full bg-plaster px-2 py-0.5 font-mono text-[12px] tabular-nums text-graphite-soft">
          <Play className="size-3 fill-current text-marko" aria-hidden />
          {clock(seconds)}
        </span>
        <span className="flex -space-x-1.5" aria-hidden>
          <Avatar tone="ana" initial="A" />
          <Avatar tone="marko" initial="M" />
          <Avatar tone="client" initial="I" />
        </span>
      </div>

      <div className="grid grid-cols-[11.5rem_1fr] max-md:grid-cols-1">
        {/* Rail */}
        <div className="relative border-r border-rule-soft bg-plaster/60 px-2 py-3 max-md:hidden">
          <p className="px-2 pb-1.5 text-[12px] text-graphite-faint">Documents</p>
          <ul className="relative flex flex-col gap-px text-[13px]">
            {docs.map((doc) => (
              <li
                key={doc.id}
                ref={(el) => {
                  if (el) rows.current.set(doc.id, el);
                  else rows.current.delete(doc.id);
                }}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-2 py-[5px] transition-[background,box-shadow,opacity] duration-200',
                  doc.id === 'launch' &&
                    'bg-paper font-medium shadow-[0_0_0_1px_theme(colors.rule.soft)]',
                  frame.dropTarget === doc.id &&
                    'bg-marko-wash shadow-[0_0_0_1px_theme(colors.marko.DEFAULT)]',
                  frame.grabbing && doc.id === 'press' && 'opacity-35',
                  frame.filed && doc.id === 'press' && 'animate-rise',
                )}
                style={{ paddingLeft: 8 + doc.depth * 14 }}
              >
                <FileText className="size-3.5 shrink-0 text-graphite-faint" aria-hidden />
                <span className="truncate">{doc.title}</span>
              </li>
            ))}
          </ul>

          {/* Marko's pointer, and the row he is carrying */}
          <div
            aria-hidden
            className={cn(
              'pointer-events-none absolute left-0 top-0 z-10 transition-[transform,opacity] duration-700 ease-[cubic-bezier(.3,.7,.2,1)]',
              frame.pointer.visible ? 'opacity-100' : 'opacity-0',
            )}
            style={{ transform: `translate(${frame.pointer.x}px, ${pointerTop + 30}px)` }}
          >
            {frame.grabbing ? (
              <span className="absolute left-3 top-4 flex whitespace-nowrap items-center gap-1.5 rounded-md border border-rule bg-paper px-2 py-1 text-[13px] shadow-lg">
                <FileText className="size-3.5 text-graphite-faint" />
                Press kit
              </span>
            ) : null}
            <svg width="16" height="20" viewBox="0 0 16 20" className="drop-shadow">
              <path
                d="M1 1l13 10.5-6 .8 3.6 6.4-2.6 1.3-3.5-6.5L1 17z"
                fill="#0F8F87"
                stroke="#fff"
                strokeWidth="1.2"
              />
            </svg>
            <span className="ml-3 rounded-md bg-marko px-1.5 py-px text-[11px] font-medium text-white">
              Marko
            </span>
          </div>
        </div>

        {/* Document */}
        <div className="relative min-h-[23rem] px-6 py-6 sm:px-9">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-[26px] font-semibold tracking-[-0.02em]">
              Launch plan
            </h3>
            <span className="flex items-center gap-1 rounded-md bg-marko-wash px-1.5 py-0.5 text-[11px] font-medium text-marko">
              <Users className="size-3" aria-hidden />
              Client
            </span>
          </div>
          <p className="mt-3 max-w-[46ch] text-[14.5px] leading-relaxed text-graphite-soft">
            The new site replaces the 2019 one. Everything below is shared with Acme in their
            portal.
          </p>
          <p className="relative mt-3 max-w-[46ch] text-[14.5px] leading-relaxed">
            {TYPED.slice(0, frame.typed)}
            <span className="relative inline-block h-[1.1em] w-0 align-[-0.15em]">
              <span
                className={cn(
                  'absolute inset-y-0 left-0 w-[2px] bg-ana',
                  frame.typed >= TYPED.length && 'animate-blink',
                )}
              />
              <span className="absolute -top-[1.05em] left-0 whitespace-nowrap rounded-[3px] rounded-bl-none bg-ana px-1 text-[10px] font-medium leading-[1.4] text-night">
                Ana
              </span>
            </span>
          </p>
          <ul className="mt-4 flex max-w-[46ch] flex-col gap-1.5 text-[14px] text-graphite-soft">
            <li className="flex items-center gap-2">
              <span className="size-3.5 rounded-[4px] bg-indigo text-center text-[10px] leading-[14px] text-white">
                ✓
              </span>
              <span className="line-through decoration-graphite-faint">Sitemap signed off</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="size-3.5 rounded-[4px] border border-rule" />
              Redirects from old URLs
            </li>
          </ul>

          {/* Billing, ticking along */}
          <div
            className={cn(
              'mt-6 inline-flex flex-col rounded-lg border px-3 py-2 text-[13px] transition-colors duration-500',
              frame.billed ? 'border-indigo/40 bg-indigo-wash' : 'border-rule-soft bg-plaster/50',
            )}
          >
            <span className="text-graphite-faint">Ready to invoice</span>
            <span className="font-medium tabular-nums">
              {frame.billed ? '12h 30m, €750.00' : '11h 45m, €705.00'}
            </span>
          </div>

          {/* The client, answering from the portal */}
          {frame.comment ? (
            <div className="absolute bottom-5 right-5 w-[17rem] animate-rise rounded-xl border border-rule bg-paper p-3 text-[13px] shadow-[0_18px_40px_-18px_rgba(28,31,37,0.45)] max-sm:left-5 max-sm:w-auto">
              <p className="flex items-center gap-1.5 text-graphite-faint">
                <MessageSquare className="size-3.5 text-client" aria-hidden />
                <span>
                  <span className="font-medium text-graphite">Ivana</span> from Acme, in the portal
                </span>
              </p>
              <p className="mt-1.5 leading-snug">
                Looks great. Can we see the mobile version before Friday?
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Avatar({ tone, initial }: { tone: 'ana' | 'marko' | 'client'; initial: string }) {
  const tones = {
    ana: 'bg-ana text-night',
    marko: 'bg-marko text-white',
    client: 'bg-client text-white',
  } as const;
  return (
    <span
      className={cn(
        'grid size-6 place-items-center rounded-full text-[11px] font-semibold ring-2 ring-paper',
        tones[tone],
      )}
    >
      {initial}
    </span>
  );
}
