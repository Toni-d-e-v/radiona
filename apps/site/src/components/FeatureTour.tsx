'use client';

import { useState } from 'react';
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

export function FeatureTour() {
  const [active, setActive] = useState(STOPS[0]!.id);
  const stop = STOPS.find((s) => s.id === active) ?? STOPS[0]!;

  return (
    <div className="grid gap-10 lg:grid-cols-[22rem_1fr] lg:gap-14">
      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label="Features"
        className="flex flex-col"
      >
        {STOPS.map((s) => {
          const selected = s.id === active;
          return (
            <button
              key={s.id}
              role="tab"
              id={`tab-${s.id}`}
              aria-selected={selected}
              aria-controls="tour-stage"
              onClick={() => setActive(s.id)}
              className={cn(
                'group border-l-2 py-4 pl-5 pr-2 text-left transition-colors',
                selected ? 'border-indigo' : 'border-rule hover:border-graphite-faint',
              )}
            >
              <span
                className={cn(
                  'block font-display text-[19px] font-semibold leading-snug tracking-[-0.01em]',
                  selected ? 'text-graphite' : 'text-graphite-soft group-hover:text-graphite',
                )}
              >
                {s.title}
              </span>
              <span
                className={cn(
                  'grid transition-[grid-template-rows] duration-300',
                  selected ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                )}
              >
                <span className="overflow-hidden">
                  <span className="block pt-2 text-[15px] leading-relaxed text-graphite-soft">
                    {s.body}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div
        id="tour-stage"
        role="tabpanel"
        aria-labelledby={`tab-${stop.id}`}
        className="relative min-h-[27rem] overflow-hidden rounded-[14px] border border-rule bg-paper"
      >
        <div key={stop.id} className="h-full animate-fade">
          <stop.Scene />
        </div>
      </div>
    </div>
  );
}
