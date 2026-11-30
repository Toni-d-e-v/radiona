'use client';

import { ChevronRight, FileText, Image as ImageIcon, Search, Upload, X } from 'lucide-react';
import { cn } from '@/lib';
import { Pointer, SceneFrame, typed, useAnchors, useSceneTime } from './kit';

const TREE = [
  { id: 'brief', title: 'Project brief', depth: 0 },
  { id: 'brand', title: 'Brand guidelines', depth: 0, folder: true },
  { id: 'logo', title: 'Logo files', depth: 1 },
  { id: 'colors', title: 'Colors and type', depth: 1 },
  { id: 'notes', title: 'Meeting notes', depth: 0 },
];

/** Filter as you type, drop a Markdown file onto a folder, open an image in place. */
export function FilesScene() {
  const [t, root] = useSceneTime(11500, 6400);
  const query = t < 2800 ? typed('logo', t, 300, 1400) : '';
  const dragging = t >= 3200 && t < 5000;
  const over = t >= 4100 && t < 5000;
  const added = t >= 5000;
  const viewer = t >= 7400 && t < 10600;
  const { stage, anchor, at } = useAnchors([query.length > 0, added, viewer]);

  const rows = [
    ...TREE.slice(0, 4),
    ...(added ? [{ id: 'voice', title: 'Brand voice', depth: 1 }] : []),
    TREE[4]!,
  ];
  const visible = query
    ? rows.filter((row) => row.id === 'brand' || row.title.toLowerCase().includes(query))
    : rows;

  const pointer =
    t < 3200
      ? at('filter', 0.2)
      : t < 4100
        ? at('stage-top', 0.85, 0)
        : t < 6800
          ? at('brand', 0.6)
          : at('thumb');

  const caption = query
    ? 'Filter by title: matches stay with the folders they live in.'
    : t < 5000
      ? 'Drop a .md file from your computer straight onto a folder…'
      : !viewer
        ? '…and it becomes a document inside it.'
        : 'Images open over the page instead of in a new tab.';

  return (
    <SceneFrame title="Website redesign / Docs" rootRef={root} stageRef={stage} caption={caption}>
      <div ref={anchor('stage-top')} className="absolute inset-x-0 top-0 h-px" />
      <div className="flex flex-col gap-3 p-5 sm:p-6">
        <div
          ref={anchor('filter')}
          className={cn(
            'flex items-center gap-2 rounded-lg border bg-paper px-3 py-2 text-[14px]',
            query
              ? 'border-indigo/50 shadow-[0_0_0_3px_theme(colors.indigo.wash)]'
              : 'border-rule-soft',
          )}
        >
          <Search className="size-4 text-graphite-faint" aria-hidden />
          {query ? (
            <span>{query}</span>
          ) : (
            <span className="text-graphite-faint">Filter documents by title…</span>
          )}
        </div>
        <ul
          className={cn(
            'relative overflow-hidden rounded-lg border text-[14px] transition-shadow',
            dragging ? 'border-indigo/40' : 'border-rule-soft',
          )}
        >
          {visible.map((row) => (
            <li
              key={row.id}
              ref={row.id === 'brand' ? anchor('brand') : undefined}
              className={cn(
                'flex items-center gap-2 border-b border-rule-soft px-3 py-2 last:border-b-0',
                row.id === 'brand' &&
                  over &&
                  'bg-indigo-wash shadow-[inset_0_0_0_1px_theme(colors.indigo.DEFAULT)]',
                row.id === 'voice' && t < 6200 && 'animate-rise bg-indigo-wash/50',
              )}
              style={{ paddingLeft: 12 + row.depth * 20 }}
            >
              {'folder' in row && row.folder ? (
                <ChevronRight className="size-3.5 rotate-90 text-graphite-faint" aria-hidden />
              ) : (
                <span className="w-3.5" />
              )}
              <FileText className="size-3.5 text-graphite-faint" aria-hidden />
              <span>
                {query && row.title.toLowerCase().includes(query) ? (
                  <>
                    <mark className="rounded-sm bg-indigo-wash px-0.5 text-indigo-deep">
                      {row.title.slice(0, query.length)}
                    </mark>
                    {row.title.slice(query.length)}
                  </>
                ) : (
                  row.title
                )}
              </span>
            </li>
          ))}
          {over ? (
            <li className="flex items-center justify-center gap-1.5 bg-paper px-3 py-1.5 text-[12px] text-graphite">
              <Upload className="size-3.5" aria-hidden /> Drop to add it inside “Brand guidelines”
            </li>
          ) : null}
        </ul>
        <div className="flex items-center gap-2 text-[12.5px] text-graphite-soft">
          <span
            ref={anchor('thumb')}
            className="grid size-10 place-items-center rounded-md border border-rule-soft bg-gradient-to-br from-indigo-wash to-marko-wash"
          >
            <ImageIcon className="size-4 text-indigo" aria-hidden />
          </span>
          logo-final.png in a comment
        </div>
      </div>

      {viewer ? (
        <div className="absolute inset-0 z-20 flex animate-fade flex-col items-center justify-center gap-2 bg-night/80 p-6">
          <div className="grid aspect-[4/3] w-[min(18rem,80%)] place-items-center rounded-lg bg-gradient-to-br from-indigo to-marko shadow-2xl">
            <span className="size-12 rotate-45 rounded-md bg-paper/90" />
          </div>
          <span className="flex items-center gap-2 rounded-lg bg-paper px-2.5 py-1 text-[12px]">
            logo-final.png <X className="size-3.5 text-graphite-faint" aria-hidden />
          </span>
        </div>
      ) : null}

      <Pointer
        to={pointer}
        who="marko"
        label="Marko"
        visible={(t > 3000 && t < 5300) || (t > 6200 && t < 7600)}
        pressed={dragging || (t > 7200 && t < 7400)}
        carrying={
          dragging ? (
            <span className="flex items-center gap-1.5 rounded-md border border-rule bg-paper px-2 py-1 text-[12.5px] shadow-lg">
              <FileText className="size-3.5 text-graphite-faint" /> brand-voice.md
            </span>
          ) : null
        }
      />
    </SceneFrame>
  );
}
