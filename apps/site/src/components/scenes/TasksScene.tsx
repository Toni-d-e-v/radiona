'use client';

import { MessageSquare } from 'lucide-react';
import { cn } from '@/lib';
import { Pointer, SceneFrame, useAnchors, useSceneTime } from './kit';

type Who = 'A' | 'M' | 'I';
const TONE: Record<Who, string> = {
  A: 'bg-ana text-night',
  M: 'bg-marko text-white',
  I: 'bg-client text-white',
};

/** A card dragged to Done; the client answers on the task they can see. */
export function TasksScene() {
  const [t, root] = useSceneTime(10500, 8800);
  const grabbing = t >= 1500 && t < 3200;
  const done = t >= 3200;
  const reply = t >= 5000;
  const { stage, anchor, at } = useAnchors([done, grabbing]);

  const columns: {
    name: string;
    id: string;
    cards: { title: string; who: Who; client?: boolean }[];
  }[] = [
    {
      name: 'To do',
      id: 'todo',
      cards: [
        { title: 'Redirects from old URLs', who: 'M' },
        { title: 'Approve homepage copy', who: 'I', client: true },
      ],
    },
    {
      name: 'In progress',
      id: 'doing',
      cards: done ? [] : [{ title: 'Mobile layouts', who: 'A' }],
    },
    {
      name: 'Done',
      id: 'done',
      cards: [
        ...(done ? [{ title: 'Mobile layouts', who: 'A' as Who }] : []),
        { title: 'Sitemap', who: 'M' },
      ],
    },
  ];

  const pointer =
    t < 2200
      ? at('mobile', 0.4, 0.5)
      : t < 3800
        ? at('col-done', 0.5, 0.25)
        : at('col-done', 0.8, 0.9);
  const caption = !done
    ? 'Ana drags Mobile layouts to Done.'
    : !reply
      ? 'Everyone sees the board change at once.'
      : 'Ivana can see the one task meant for her, and answers on it from the portal.';

  return (
    <SceneFrame title="Website redesign / Tasks" rootRef={root} stageRef={stage} caption={caption}>
      <div className="grid gap-3 p-5 sm:grid-cols-3 sm:p-6">
        {columns.map((column) => (
          <div
            key={column.id}
            ref={anchor(`col-${column.id}`)}
            className={cn(
              'min-h-[12rem] rounded-lg bg-plaster/70 p-2.5 transition-shadow',
              grabbing &&
                t > 2300 &&
                column.id === 'done' &&
                'shadow-[0_0_0_2px_theme(colors.ana.DEFAULT)]',
            )}
          >
            <p className="px-1 pb-2 text-[12px] text-graphite-faint">
              {column.name} <span className="tabular-nums">{column.cards.length}</span>
            </p>
            <ul className="flex flex-col gap-2">
              {column.cards.map((card) => (
                <li
                  key={card.title}
                  ref={card.title === 'Mobile layouts' ? anchor('mobile') : undefined}
                  className={cn(
                    'relative rounded-md border border-rule-soft bg-paper px-2.5 py-2 text-[13px] leading-snug',
                    card.title === 'Mobile layouts' && grabbing && 'opacity-35',
                    card.title === 'Mobile layouts' && done && t < 4200 && 'animate-rise',
                  )}
                >
                  <span
                    className={cn(
                      column.id === 'done' &&
                        'text-graphite-soft line-through decoration-graphite-faint',
                    )}
                  >
                    {card.title}
                  </span>
                  <span className="mt-2 flex items-center justify-between">
                    {card.client ? (
                      <span className="rounded bg-marko-wash px-1 text-[10.5px] text-marko">
                        Client can see
                      </span>
                    ) : (
                      <span />
                    )}
                    <span
                      className={cn(
                        'grid size-5 place-items-center rounded-full text-[10px] font-semibold',
                        TONE[card.who],
                      )}
                    >
                      {card.who}
                    </span>
                  </span>
                  {card.client && reply ? (
                    <span className="mt-2 flex animate-rise items-start gap-1.5 rounded-md bg-client-wash px-2 py-1.5 text-[12px]">
                      <MessageSquare className="mt-0.5 size-3 shrink-0 text-client" aria-hidden />
                      <span>
                        <span className="font-medium">Ivana:</span> Approved, go ahead.
                      </span>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Pointer
        to={pointer}
        who="ana"
        label="Ana"
        visible={t > 600 && t < 4300}
        pressed={grabbing}
        carrying={
          grabbing ? (
            <span className="block w-40 rounded-md border border-rule bg-paper px-2.5 py-2 text-[13px] shadow-lg">
              Mobile layouts
            </span>
          ) : null
        }
      />
    </SceneFrame>
  );
}
