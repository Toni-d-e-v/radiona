'use client';

import { useEffect, useRef, useState } from 'react';
import { DocsScene } from './scenes/DocsScene';
import { FilesScene } from './scenes/FilesScene';
import { MoneyScene } from './scenes/MoneyScene';
import { PortalScene } from './scenes/PortalScene';
import { TasksScene } from './scenes/TasksScene';
import { cn } from '@/lib';

interface Stop {
  id: string;
  title: string;
  body: string;
  Scene: () => React.ReactElement;
}

const STOPS: Stop[] = [
  {
    id: 'docs',
    title: 'Documents you write together',
    body: 'Live cursors, nested pages, code with highlighting. Paste Markdown from anywhere, or drop .md files in and take them back out.',
    Scene: DocsScene,
  },
  {
    id: 'portal',
    title: 'A portal that shows clients only what you choose',
    body: 'Every document, task and file says who can see it. Clients sign in to their own portal and never meet your internal notes.',
    Scene: PortalScene,
  },
  {
    id: 'tasks',
    title: 'Tasks across every project',
    body: 'Board or list per project, one “My work” view across all of them, and tasks you can share with the client when they need to act.',
    Scene: TasksScene,
  },
  {
    id: 'money',
    title: 'Time that turns into invoices',
    body: 'Start a timer or type 1:30. Rates per project. Pick a client and a month, and the invoice fills itself, with your tax, terms and PDF.',
    Scene: MoneyScene,
  },
  {
    id: 'files',
    title: 'Files and search that keep up',
    body: 'Docs arranged like a file manager, images that open in place, and one search over documents, tasks and comments.',
    Scene: FilesScene,
  },
];

/**
 * The tour follows the scroll: steps pass on the left while the scene on the
 * right stays put and changes to match. On small screens each step simply
 * carries its own scene.
 */
export function FeatureTour() {
  const [active, setActive] = useState(STOPS[0]!.id);
  const steps = useRef(new Map<string, HTMLElement>());
  const stop = STOPS.find((s) => s.id === active) ?? STOPS[0]!;
  const index = STOPS.indexOf(stop);

  // The step crossing the middle of the screen is the one on stage.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.getAttribute('data-step');
          if (entry.isIntersecting && id) setActive(id);
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const el of steps.current.values()) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="grid gap-10 lg:grid-cols-[22rem_1fr] lg:gap-14">
      <ol className="flex flex-col gap-14 lg:gap-0">
        {STOPS.map((s, i) => {
          const current = s.id === active;
          return (
            <li
              key={s.id}
              data-step={s.id}
              ref={(el) => {
                if (el) steps.current.set(s.id, el);
                else steps.current.delete(s.id);
              }}
              className="flex flex-col justify-center lg:min-h-[78vh]"
            >
              <button
                type="button"
                onClick={() =>
                  steps.current.get(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }
                className={cn(
                  'border-l-2 py-1 pl-5 text-left transition-[border-color,opacity] duration-300',
                  current ? 'border-indigo' : 'border-rule lg:opacity-45 lg:hover:opacity-80',
                )}
              >
                <span className="block text-[13px] tabular-nums text-graphite-faint">
                  {i + 1} of {STOPS.length}
                </span>
                <span className="mt-1 block font-display text-[clamp(1.35rem,2vw,1.6rem)] font-semibold leading-snug tracking-[-0.015em]">
                  {s.title}
                </span>
                <span className="mt-2.5 block text-[16px] leading-relaxed text-graphite-soft">
                  {s.body}
                </span>
              </button>
              {/* Small screens: the scene sits right under its step. */}
              <div className="mt-6 h-[27rem] overflow-hidden rounded-[14px] border border-rule bg-paper lg:hidden">
                <s.Scene />
              </div>
            </li>
          );
        })}
      </ol>

      <div className="hidden lg:block">
        <div className="sticky top-[calc(50vh-14.5rem)]">
          <div
            aria-label={`${stop.title}, shown working`}
            className="relative h-[27rem] overflow-hidden rounded-[14px] border border-rule bg-paper shadow-[0_30px_60px_-34px_rgba(28,31,37,0.4)]"
          >
            <div key={stop.id} className="h-full animate-fade">
              <stop.Scene />
            </div>
          </div>
          <div className="mt-4 flex gap-1.5" aria-hidden>
            {STOPS.map((s, i) => (
              <span
                key={s.id}
                className={cn(
                  'h-1 flex-1 rounded-full transition-colors duration-300',
                  i <= index ? 'bg-indigo' : 'bg-rule',
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
