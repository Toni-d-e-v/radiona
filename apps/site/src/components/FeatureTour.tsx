'use client';

import { useEffect, useRef, useState } from 'react';
import { AtSign, FileText, Globe, LayoutTemplate, Search } from 'lucide-react';
import { DOCS_BEATS, DocsScene } from './scenes/DocsScene';
import { FILES_BEATS, FilesScene } from './scenes/FilesScene';
import { MONEY_BEATS, MoneyScene } from './scenes/MoneyScene';
import { PORTAL_BEATS, PortalScene } from './scenes/PortalScene';
import { TASKS_BEATS, TasksScene } from './scenes/TasksScene';
import type { Beat } from './scenes/kit';
import { cn } from '@/lib';

interface Tile {
  id: string;
  title: string;
  body: string;
  Scene: (props: { beat: number }) => React.ReactElement;
  beats: Beat[];
  /** Wide tiles take seven of twelve columns, narrow ones five. */
  wide: boolean;
}

const TILES: Tile[] = [
  {
    id: 'docs',
    title: 'Documents you write together',
    body: 'Live cursors and nested pages. Paste Markdown from anywhere, export it back out.',
    Scene: DocsScene,
    beats: DOCS_BEATS,
    wide: true,
  },
  {
    id: 'portal',
    title: 'Clients see only what you share',
    body: 'Each document says who can read it, checked on the server.',
    Scene: PortalScene,
    beats: PORTAL_BEATS,
    wide: false,
  },
  {
    id: 'files',
    title: 'Docs that work like a file manager',
    body: 'Filter, drag to nest, drop files in from your desktop.',
    Scene: FilesScene,
    beats: FILES_BEATS,
    wide: false,
  },
  {
    id: 'money',
    title: 'Time that turns into invoices',
    body: 'Rates per project. Pick a client and a month; the invoice fills itself, tax and PDF included.',
    Scene: MoneyScene,
    beats: MONEY_BEATS,
    wide: true,
  },
  {
    id: 'tasks',
    title: 'Tasks the client can act on',
    body: 'Boards per project, My work across all of them, and tasks you share when you need an answer.',
    Scene: TasksScene,
    beats: TASKS_BEATS,
    wide: true,
  },
];

const MORE = [
  { Icon: AtSign, text: 'Type @ to mention anyone who can read the thread' },
  { Icon: Search, text: 'One search over documents, tasks and comments' },
  { Icon: Globe, text: 'Public pages on your domain, with password and expiry' },
  { Icon: LayoutTemplate, text: 'Start new projects from templates of your best ones' },
  { Icon: FileText, text: 'Your logo, color and details on every invoice PDF' },
];

/** A scene plays its steps by itself while it's on screen, pausing between them. */
function useAutoBeat(beats: Beat[], ref: React.RefObject<HTMLElement | null>): number {
  const [beat, setBeat] = useState(0);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setSeen(entry?.isIntersecting ?? false),
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  useEffect(() => {
    if (!seen) return;
    const step = beats[beat];
    if (!step) return;
    const id = window.setTimeout(
      () => setBeat((b) => (b + 1) % beats.length),
      step.to - step.from + 1800,
    );
    return () => window.clearTimeout(id);
  }, [beats, beat, seen]);
  return beat;
}

function SceneTile({ tile }: { tile: Tile }) {
  const ref = useRef<HTMLElement>(null);
  const beat = useAutoBeat(tile.beats, ref);
  const step = tile.beats[beat];

  return (
    <article
      ref={ref}
      aria-labelledby={`tile-${tile.id}`}
      className={cn(
        'flex flex-col overflow-hidden rounded-[18px] border border-rule bg-plaster-deep/60',
        tile.wide ? 'lg:col-span-7' : 'lg:col-span-5',
      )}
    >
      <div className="px-6 pb-5 pt-6 sm:px-7">
        <h3
          id={`tile-${tile.id}`}
          className="font-display text-[21px] font-semibold leading-snug tracking-[-0.015em]"
        >
          {tile.title}
        </h3>
        <p className="mt-1.5 max-w-[34rem] text-[15px] leading-relaxed text-graphite-soft">
          {tile.body}
        </p>
        <p className="mt-4 flex items-center gap-2.5 text-[13.5px]">
          <span className="flex gap-1" aria-hidden>
            {tile.beats.map((b, i) => (
              <span
                key={b.text}
                className={cn(
                  'size-1.5 rounded-full transition-colors duration-300',
                  i === beat ? 'bg-indigo' : 'bg-rule',
                )}
              />
            ))}
          </span>
          <span key={step?.text} className="animate-fade font-medium text-graphite">
            {step?.text}
          </span>
        </p>
      </div>
      {/* The window sits on the tile's floor, cut by its bottom edge. */}
      <div className="mt-auto px-4 sm:px-6">
        <div className="h-[23rem] overflow-hidden rounded-t-[12px] border border-b-0 border-rule bg-paper shadow-[0_-18px_40px_-28px_rgba(28,31,37,0.35)]">
          <tile.Scene beat={beat} />
        </div>
      </div>
    </article>
  );
}

/** Every part of radiona at once, each tile showing its part working. */
export function FeatureTour() {
  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
      {TILES.map((tile) => (
        <SceneTile key={tile.id} tile={tile} />
      ))}
      <article
        aria-labelledby="tile-more"
        className="flex flex-col rounded-[18px] border border-rule bg-night p-6 text-paper sm:p-7 lg:col-span-5"
      >
        <h3
          id="tile-more"
          className="font-display text-[21px] font-semibold leading-snug tracking-[-0.015em]"
        >
          And the parts you’ll use every day
        </h3>
        <ul className="mt-6 flex flex-col gap-4 text-[15px] leading-snug text-[#C9CDD4]">
          {MORE.map(({ Icon, text }) => (
            <li key={text} className="flex items-start gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/10 text-white">
                <Icon className="size-3.5" aria-hidden />
              </span>
              <span className="pt-1">{text}</span>
            </li>
          ))}
        </ul>
        <a
          href="/docs"
          className="mt-auto pt-8 text-[14.5px] font-medium text-white underline-offset-4 hover:underline"
        >
          Read how it all works in the docs
        </a>
      </article>
    </div>
  );
}
