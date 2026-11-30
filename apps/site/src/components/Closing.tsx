'use client';

import { useEffect, useRef, useState } from 'react';
import { GitHubMark } from './SiteChrome';
import { useReducedMotion } from './scenes/kit';
import { DEMO_URL, GITHUB_URL, cn } from '@/lib';
import type { Copy } from '@/copy';

const WHO = [
  ['A', 'bg-ana text-night'],
  ['M', 'bg-marko text-white'],
  ['I', 'bg-client text-white'],
  ['€', 'bg-indigo text-white'],
] as const;

/** The last word, with the workshop still busy underneath it. */
export function Closing({ copy }: { copy: Copy['closing'] }) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setSeen(entry?.isIntersecting ?? false));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!seen) return;
    const id = window.setInterval(
      () => setIndex((i) => (i + 1) % copy.ticker.length),
      reduced ? 4000 : 2400,
    );
    return () => window.clearInterval(id);
  }, [seen, reduced, copy.ticker.length]);

  const [initial, tone] = WHO[index % WHO.length]!;

  return (
    <div ref={root} className="mx-auto flex max-w-page flex-col gap-10 px-5 py-24 sm:px-8">
      <p className="flex items-center gap-3 text-[15px] text-[#B9BEC6]" aria-live="off">
        <span
          className={cn(
            'grid size-7 place-items-center rounded-full text-[12px] font-semibold transition-colors duration-300',
            tone,
          )}
          aria-hidden
        >
          {initial}
        </span>
        <span key={index} className="animate-rise">
          {copy.ticker[index]}
        </span>
        <span className="relative ml-1 flex size-2" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-marko/60" />
          <span className="relative inline-flex size-2 rounded-full bg-marko" />
        </span>
      </p>
      <div className="flex flex-col items-start gap-8 md:flex-row md:items-end md:justify-between">
        <h2 className="max-w-[38rem] font-display text-[clamp(2.4rem,5.4vw,4.2rem)] font-semibold leading-[0.98] tracking-[-0.035em]">
          {copy.title}
        </h2>
        <div className="flex flex-wrap gap-3">
          <a
            href={GITHUB_URL}
            className="flex items-center gap-2.5 rounded-xl bg-paper px-5 py-3 text-[15.5px] font-medium text-graphite transition-colors hover:bg-white"
          >
            <GitHubMark className="size-[18px]" />
            {copy.github}
          </a>
          {DEMO_URL ? (
            <a
              href={DEMO_URL}
              className="rounded-xl border border-white/20 px-5 py-3 text-[15.5px] font-medium text-paper transition-colors hover:border-white/50"
            >
              {copy.demo}
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
