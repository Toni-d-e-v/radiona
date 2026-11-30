'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib';

export interface Beat {
  /** What happens, in a few words, shown beside the scene. */
  text: string;
  /** The stretch of the scene's timeline this step plays, in ms. */
  from: number;
  to: number;
}

export function useReducedMotion(): boolean {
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

/**
 * The scene's clock, steered by which step is current. Entering a step plays
 * it once at natural speed, then holds on its last frame; going back replays
 * from that step's start. Reduced motion jumps straight to the end of a step.
 */
export function useBeatTime(beats: Beat[], beat: number): number {
  const reduced = useReducedMotion();
  const [t, setT] = useState(beats[0]?.from ?? 0);
  useEffect(() => {
    const step = beats[Math.max(0, Math.min(beat, beats.length - 1))];
    if (!step) return;
    if (reduced) {
      setT(step.to);
      return;
    }
    const started = performance.now();
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      const next = Math.min(step.to, step.from + (now - started));
      // About 30 frames a second is plenty for these scenes.
      if (now - last > 32 || next === step.to) {
        setT(next);
        last = now;
      }
      if (next < step.to) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [beats, beat, reduced]);
  return t;
}

/** Characters of `text` typed between `from` and `to` ms. */
export function typed(text: string, t: number, from: number, to: number): string {
  if (t <= from) return '';
  if (t >= to) return text;
  return text.slice(0, Math.round(((t - from) / (to - from)) * text.length));
}

/**
 * Named spots in a scene, measured relative to the scene, so a pointer can travel
 * to real elements whatever the screen width.
 */
export function useAnchors(deps: unknown[]): {
  anchor: (name: string) => (el: HTMLElement | null) => void;
  at: (name: string, dx?: number, dy?: number) => { x: number; y: number };
  stage: React.RefObject<HTMLDivElement | null>;
} {
  const stage = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const [boxes, setBoxes] = useState<
    Record<string, { x: number; y: number; w: number; h: number }>
  >({});

  const measure = useCallback(() => {
    const base = stage.current?.getBoundingClientRect();
    if (!base) return;
    const next: Record<string, { x: number; y: number; w: number; h: number }> = {};
    for (const [name, el] of els.current) {
      const r = el.getBoundingClientRect();
      next[name] = { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
    }
    setBoxes(next);
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(measure, deps);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  return {
    stage,
    anchor: (name) => (el) => {
      if (el) els.current.set(name, el);
      else els.current.delete(name);
    },
    at: (name, dx = 0.5, dy = 0.5) => {
      const b = boxes[name];
      return b ? { x: b.x + b.w * dx, y: b.y + b.h * dy } : { x: -40, y: -40 };
    },
  };
}

const POINTER_TONES = {
  marko: { fill: '#0F8F87', tag: 'bg-marko text-white' },
  ana: { fill: '#E0A100', tag: 'bg-ana text-night' },
  client: { fill: '#C2410C', tag: 'bg-client text-white' },
  you: { fill: '#4F46E5', tag: 'bg-indigo text-white' },
} as const;

/** Someone's mouse, gliding to `to`. Pressed shrinks it a touch, like a click. */
export function Pointer({
  to,
  who,
  label,
  visible = true,
  pressed = false,
  carrying,
}: {
  to: { x: number; y: number };
  who: keyof typeof POINTER_TONES;
  label: string;
  visible?: boolean;
  pressed?: boolean;
  carrying?: React.ReactNode;
}) {
  const tone = POINTER_TONES[who];
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute left-0 top-0 z-30 transition-[transform,opacity] duration-700 ease-[cubic-bezier(.3,.7,.2,1)]',
        visible ? 'opacity-100' : 'opacity-0',
      )}
      style={{ transform: `translate(${to.x}px, ${to.y}px)` }}
    >
      {carrying ? <div className="absolute left-3 top-4 whitespace-nowrap">{carrying}</div> : null}
      <svg
        width="16"
        height="20"
        viewBox="0 0 16 20"
        className={cn('drop-shadow transition-transform duration-150', pressed && 'scale-75')}
      >
        <path
          d="M1 1l13 10.5-6 .8 3.6 6.4-2.6 1.3-3.5-6.5L1 17z"
          fill={tone.fill}
          stroke="#fff"
          strokeWidth="1.2"
        />
      </svg>
      <span
        className={cn(
          'ml-3 inline-block rounded-md px-1.5 py-px text-[11px] font-medium',
          tone.tag,
        )}
      >
        {label}
      </span>
    </div>
  );
}

const PEOPLE = [
  ['A', 'bg-ana text-night'],
  ['M', 'bg-marko text-white'],
  ['I', 'bg-client text-white'],
] as const;

/** The same window as the hero: radiona's bar, where you are, who is here. */
export function AppWindow({
  crumb,
  stageRef,
  children,
}: {
  crumb: string;
  stageRef?: React.Ref<HTMLDivElement>;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-rule-soft px-4 py-2.5 text-[13px]">
        <span className="flex shrink-0 items-center gap-1.5 font-medium">
          <span className="size-2 rotate-45 rounded-[1px] bg-indigo" aria-hidden />
          radiona
        </span>
        <span className="truncate text-graphite-faint">{crumb}</span>
        <span className="ml-auto flex shrink-0 -space-x-1.5" aria-hidden>
          {PEOPLE.map(([initial, tone]) => (
            <span
              key={initial}
              className={cn(
                'grid size-6 place-items-center rounded-full text-[11px] font-semibold ring-2 ring-paper',
                tone,
              )}
            >
              {initial}
            </span>
          ))}
        </span>
      </div>
      <div ref={stageRef} className="relative flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  );
}

/** A small left rail of documents, as in the app. */
export function DocRail({
  items,
  active,
}: {
  items: { title: string; depth?: number }[];
  active: string;
}) {
  return (
    <div className="hidden w-44 shrink-0 border-r border-rule-soft bg-plaster/60 px-2 py-3 md:block">
      <p className="px-2 pb-1.5 text-[12px] text-graphite-faint">Documents</p>
      <ul className="flex flex-col gap-px text-[13px]">
        {items.map((item) => (
          <li
            key={item.title}
            className={cn(
              'truncate rounded-md px-2 py-[5px]',
              item.title === active &&
                'bg-paper font-medium shadow-[0_0_0_1px_theme(colors.rule.soft)]',
            )}
            style={{ paddingLeft: 8 + (item.depth ?? 0) * 14 }}
          >
            {item.title}
          </li>
        ))}
      </ul>
    </div>
  );
}
