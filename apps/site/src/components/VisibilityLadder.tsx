'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Eye, Globe, Link2, Lock, Users } from 'lucide-react';
import { AppWindow, Pointer, useAnchors, useReducedMotion } from './scenes/kit';
import { cn } from '@/lib';
import type { Copy } from '@/copy';

const LEVELS = [
  {
    name: 'Private',
    who: 'Only the person who wrote it.',
    Icon: Lock,
    chip: 'bg-plaster-deep text-graphite',
  },
  {
    name: 'Internal',
    who: 'Everyone on your team working on the project.',
    Icon: Users,
    chip: 'bg-plaster-deep text-graphite-soft',
  },
  {
    name: 'Client',
    who: 'Your team, plus the client in their portal.',
    Icon: Eye,
    chip: 'bg-marko-wash text-marko',
  },
  {
    name: 'Public',
    who: 'Anyone with the link. Add a password or an expiry date if you like.',
    Icon: Globe,
    chip: 'bg-indigo-wash text-indigo-deep',
  },
] as const;

const AUDIENCE = [
  { from: 0, who: 'You', note: 'wrote it', people: [['T', 'bg-indigo text-white']] },
  {
    from: 1,
    who: 'Your team',
    note: 'Ana, Marko',
    people: [
      ['A', 'bg-ana text-night'],
      ['M', 'bg-marko text-white'],
    ],
  },
  { from: 2, who: 'Acme', note: 'Ivana, in the portal', people: [['I', 'bg-client text-white']] },
  { from: 3, who: 'Anyone with the link', note: 'password: on', people: [] },
] as const;

/** Each level holds for a while; in between, a pointer opens the menu and picks the next. */
const HOLD = 2000;
const PICK = 1400;

function useLadder(root: React.RefObject<HTMLElement | null>) {
  const reduced = useReducedMotion();
  const [level, setLevel] = useState(0);
  const [picking, setPicking] = useState(false);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setSeen(entry?.isIntersecting ?? false),
      { threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [root]);

  useEffect(() => {
    if (!seen) return;
    // Reduced motion: still step through the ladder, just without the pointer.
    if (reduced) {
      const id = window.setTimeout(() => setLevel((l) => (l + 1) % LEVELS.length), HOLD + PICK);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(
      () => {
        if (!picking) setPicking(true);
        else {
          setPicking(false);
          setLevel((l) => (l + 1) % LEVELS.length);
        }
      },
      picking ? PICK : HOLD,
    );
    return () => window.clearTimeout(id);
  }, [reduced, seen, picking, level]);

  return { level, picking };
}

/** The ladder in words on the left, and one document climbing it on the right. */
export function VisibilityLadder({ copy }: { copy: Copy['ladder'] }) {
  const root = useRef<HTMLDivElement>(null);
  const { level, picking } = useLadder(root);
  const next = (level + 1) % LEVELS.length;
  const { stage, anchor, at } = useAnchors([picking, level]);
  const current = LEVELS[level]!;

  return (
    <div ref={root} className="grid items-center gap-12 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
      <ol className="flex flex-col">
        {LEVELS.map((step, index) => {
          const now = index === level;
          const below = index < level;
          return (
            <li key={step.name} className="relative flex gap-5 pb-8 last:pb-0">
              {index < LEVELS.length - 1 ? (
                <span
                  aria-hidden
                  className={cn(
                    'absolute left-[13px] top-8 h-[calc(100%-1.5rem)] w-px transition-colors duration-500',
                    below ? 'bg-indigo/50' : 'bg-rule',
                  )}
                />
              ) : null}
              <span
                className={cn(
                  'relative mt-0.5 grid size-[27px] shrink-0 place-items-center rounded-full border text-[12.5px] font-semibold transition-colors duration-500',
                  now && 'border-indigo bg-indigo text-white',
                  below && 'border-indigo/30 bg-indigo-wash text-indigo',
                  !now && !below && 'border-rule bg-paper text-graphite-faint',
                )}
              >
                {below ? <Check className="size-3.5" aria-hidden /> : index + 1}
              </span>
              <div className={cn('transition-opacity duration-500', !now && 'opacity-55')}>
                <p className="font-display text-[22px] font-semibold tracking-[-0.015em]">
                  {step.name}
                </p>
                <p className="mt-1 text-[16px] leading-relaxed text-graphite-soft">
                  {copy.who[index] ?? step.who}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <div
        className="h-[27rem] overflow-hidden rounded-[14px] border border-rule bg-paper shadow-[0_1px_0_#fff_inset,0_30px_60px_-30px_rgba(28,31,37,0.35)]"
        role="img"
        aria-label={copy.windowLabel}
      >
        <AppWindow crumb="Acme Inc / Website redesign / Launch plan" stageRef={stage}>
          <div className="flex h-full flex-col p-6">
            <div className="flex items-center justify-between gap-3">
              <h4 className="font-display text-[24px] font-semibold tracking-[-0.02em]">
                Launch plan
              </h4>
              <span className="relative">
                <span
                  ref={anchor('chip')}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] font-medium transition-colors duration-300',
                    current.chip,
                  )}
                >
                  <current.Icon className="size-3.5" aria-hidden />
                  {current.name}
                </span>
                {picking ? (
                  <span className="absolute right-0 top-9 z-20 w-40 animate-rise rounded-lg border border-rule bg-paper py-1 text-[13px] shadow-lg">
                    {LEVELS.map(({ name, Icon }, i) => (
                      <span
                        key={name}
                        ref={i === next ? anchor('next') : undefined}
                        className={cn(
                          'flex items-center gap-2 px-3 py-1.5',
                          i === next && 'bg-plaster',
                          i === level && 'font-medium',
                        )}
                      >
                        <Icon className="size-3.5 text-graphite-faint" aria-hidden />
                        {name}
                      </span>
                    ))}
                  </span>
                ) : null}
              </span>
            </div>

            <p className="mt-6 text-[12.5px] text-graphite-faint">Who can open it</p>
            <ul className="mt-2 flex flex-col overflow-hidden rounded-lg border border-rule-soft">
              {AUDIENCE.map((row) => {
                const open = level >= row.from;
                return (
                  <li
                    key={row.who}
                    className={cn(
                      'flex items-center gap-3 border-b border-rule-soft px-3.5 py-2.5 text-[14px] transition-colors duration-500 last:border-b-0',
                      open ? 'bg-paper' : 'bg-plaster/60 text-graphite-faint',
                    )}
                  >
                    <span className="flex w-12 shrink-0 -space-x-1.5">
                      {row.people.length > 0 ? (
                        row.people.map(([initial, tone]) => (
                          <span
                            key={initial}
                            className={cn(
                              'grid size-6 place-items-center rounded-full text-[11px] font-semibold ring-2 ring-paper transition-opacity duration-500',
                              tone,
                              !open && 'opacity-30',
                            )}
                          >
                            {initial}
                          </span>
                        ))
                      ) : (
                        <span
                          className={cn(
                            'grid size-6 place-items-center rounded-full bg-indigo-wash text-indigo transition-opacity duration-500',
                            !open && 'opacity-30',
                          )}
                        >
                          <Link2 className="size-3.5" aria-hidden />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('font-medium', open && 'text-graphite')}>{row.who}</span>
                      <span className="ml-2 text-[12.5px] text-graphite-faint">{row.note}</span>
                    </span>
                    {open ? (
                      <Check className="size-4 text-marko" aria-label="Can open it" />
                    ) : (
                      <Lock className="size-3.5" aria-label="Can’t open it" />
                    )}
                  </li>
                );
              })}
            </ul>

            <p
              className={cn(
                'mt-auto truncate rounded-md border border-dashed px-3 py-2 font-mono text-[12px] transition-colors duration-500',
                level === 3
                  ? 'border-indigo/40 text-indigo-deep'
                  : 'border-rule text-graphite-faint',
              )}
            >
              {level === 3 ? 'docs.studionord.com/p/launch-plan' : 'No public link'}
            </p>
          </div>
          <Pointer
            to={picking ? at('next', 0.6) : at('chip', 0.5, 0.6)}
            who="you"
            label="You"
            visible={picking}
            pressed={false}
          />
        </AppWindow>
      </div>
    </div>
  );
}
