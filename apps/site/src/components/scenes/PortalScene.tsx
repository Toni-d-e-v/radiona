'use client';

import { Eye, Globe, Lock, Users } from 'lucide-react';
import { cn } from '@/lib';
import { Pointer, SceneFrame, typed, useAnchors, useSceneTime } from './kit';

const LEVELS = [
  { name: 'Private', Icon: Lock },
  { name: 'Internal', Icon: Users },
  { name: 'Client', Icon: Eye },
  { name: 'Public', Icon: Globe },
] as const;

/** Moving one document from Internal to Client puts it in the client's portal; the rest stays shut. */
export function PortalScene() {
  const [t, root] = useSceneTime(11500, 9800);
  const menu = t >= 1900 && t < 3300;
  const shared = t >= 3300;
  const url = typed('/portal/pages/budget', t, 5600, 7000);
  const blocked = t >= 7400;
  const { stage, anchor, at } = useAnchors([menu, shared]);

  const pointer = t < 2600 ? at('chip') : at('opt-client');

  const items = [
    { id: 'launch', title: 'Launch plan', level: shared ? 'Client' : 'Internal' },
    { id: 'budget', title: 'Budget and margins', level: 'Internal' },
    { id: 'copy', title: 'Homepage copy', level: 'Client' },
    { id: 'contracts', title: 'Freelancer contracts', level: 'Private' },
  ];

  const caption = !shared
    ? 'Launch plan is internal: only the team can open it.'
    : t < 5400
      ? 'One click to Client, and it appears in Acme’s portal.'
      : !blocked
        ? 'Ivana tries the budget page’s address directly…'
        : '…and the server answers as if it didn’t exist.';

  return (
    <SceneFrame title="Who sees what" rootRef={root} stageRef={stage} caption={caption}>
      <div className="grid h-full sm:grid-cols-2">
        <div className="p-5">
          <p className="mb-3 text-[12px] text-graphite-faint">Your team</p>
          <ul className="flex flex-col gap-2.5 text-[14px]">
            {items.map((item) => (
              <li key={item.id} className="relative flex items-center justify-between gap-2">
                <span className="truncate">{item.title}</span>
                <span
                  ref={item.id === 'launch' ? anchor('chip') : undefined}
                  className={cn(
                    'shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-colors duration-300',
                    item.level === 'Client'
                      ? 'bg-marko-wash text-marko'
                      : 'bg-plaster-deep text-graphite-soft',
                  )}
                >
                  {item.level}
                </span>
                {item.id === 'launch' && menu ? (
                  <span className="absolute right-0 top-7 z-20 w-36 animate-rise rounded-lg border border-rule bg-paper py-1 text-[12.5px] shadow-lg">
                    {LEVELS.map(({ name, Icon }) => (
                      <span
                        key={name}
                        ref={name === 'Client' ? anchor('opt-client') : undefined}
                        className={cn(
                          'flex items-center gap-1.5 px-2.5 py-1.5',
                          name === 'Client' && t >= 2900 && 'bg-plaster',
                        )}
                      >
                        <Icon className="size-3.5 text-graphite-faint" /> {name}
                      </span>
                    ))}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-rule-soft bg-plaster/50 p-5 sm:border-l sm:border-t-0">
          <p className="mb-3 text-[12px] text-graphite-faint">Acme’s portal</p>
          <ul className="flex flex-col gap-2.5 text-[14px]">
            {shared ? (
              <li className="flex animate-rise items-center gap-2 rounded-md bg-marko-wash/60 px-1.5 py-0.5 -mx-1.5">
                <Eye className="size-3.5 text-marko" aria-hidden /> Launch plan
              </li>
            ) : null}
            <li className="flex items-center gap-2">
              <Eye className="size-3.5 text-marko" aria-hidden /> Homepage copy
            </li>
          </ul>

          {t >= 5400 ? (
            <div className="mt-6 animate-rise overflow-hidden rounded-lg border border-rule bg-paper text-[12.5px]">
              <div className="border-b border-rule-soft px-3 py-1.5 font-mono text-graphite-soft">
                {url}
                {!blocked ? (
                  <span className="ml-px inline-block h-3 w-px animate-blink bg-graphite align-middle" />
                ) : null}
              </div>
              {blocked ? (
                <p className="animate-fade px-3 py-3">
                  <span className="font-display text-[15px] font-semibold">Not found</span>
                  <span className="mt-0.5 block text-graphite-faint">
                    This page doesn’t exist or you can’t see it.
                  </span>
                </p>
              ) : (
                <p className="px-3 py-3 text-graphite-faint">Loading…</p>
              )}
            </div>
          ) : null}
        </div>
      </div>
      <Pointer
        to={pointer}
        who="you"
        label="You"
        visible={t > 600 && t < 3700}
        pressed={(t > 1700 && t < 1900) || (t > 3100 && t < 3300)}
      />
    </SceneFrame>
  );
}
