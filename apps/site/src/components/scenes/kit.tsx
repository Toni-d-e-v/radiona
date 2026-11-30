'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib';

/**
 * Milliseconds into a looping scene. Ticks only while the scene is on screen;
 * for reduced motion it holds at `still`, the one frame that tells the story.
 */
export function useSceneTime(
  period: number,
  still: number,
): [number, React.RefObject<HTMLDivElement | null>] {
  const root = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry?.isIntersecting ?? true),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !visible) return;
    const started = performance.now() - t;
    const id = window.setInterval(() => setT((performance.now() - started) % period), 80);
    return () => window.clearInterval(id);
    // Resume from where it paused, not from the start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, visible, period]);

  return [reduced ? still : t, root];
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

/** A scene's frame: a title bar and a positioned stage for pointers. */
export function SceneFrame({
  title,
  stageRef,
  rootRef,
  caption,
  children,
}: {
  title: string;
  stageRef?: React.Ref<HTMLDivElement>;
  rootRef?: React.Ref<HTMLDivElement>;
  /** What is happening right now, in words, for screen readers and skimmers. */
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <div ref={rootRef} className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-rule-soft px-5 py-3 text-[13px] text-graphite-faint">
        <span className="truncate">{title}</span>
      </div>
      <div ref={stageRef} className="relative flex-1 overflow-hidden">
        {children}
      </div>
      <p className="border-t border-rule-soft px-5 py-2.5 text-[13px] text-graphite-soft">
        {caption}
      </p>
    </div>
  );
}
