'use client';

import { useState } from 'react';
import {
  Clock,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  FolderTree,
  Globe,
  Lock,
  Search,
  Upload,
  Users,
} from 'lucide-react';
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
        className="relative min-h-[24rem] overflow-hidden rounded-[14px] border border-rule bg-paper"
      >
        <div key={stop.id} className="h-full animate-fade">
          <stop.Scene />
        </div>
      </div>
    </div>
  );
}

/* ——— Scenes: small, honest pictures of each part of the app ——— */

function SceneFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-rule-soft px-5 py-3 text-[13px] text-graphite-faint">
        {title}
      </div>
      <div className="flex-1 p-5 sm:p-7">{children}</div>
    </div>
  );
}

function DocsScene() {
  return (
    <SceneFrame title="Acme Inc / Website redesign / API notes">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-display text-[22px] font-semibold tracking-[-0.02em]">API notes</h4>
        <span className="flex gap-1.5 text-[12px] text-graphite-soft">
          <span className="flex items-center gap-1 rounded-md border border-rule-soft px-2 py-1">
            <Upload className="size-3" aria-hidden /> Import
          </span>
          <span className="flex items-center gap-1 rounded-md border border-rule-soft px-2 py-1">
            <FileDown className="size-3" aria-hidden /> Export
          </span>
        </span>
      </div>
      <p className="mt-3 text-[14px] text-graphite-soft">
        Pasted from Notion. The headings, lists and code came along.
      </p>
      <div className="mt-4 overflow-hidden rounded-lg border border-rule-soft bg-plaster/60 font-mono text-[12.5px] leading-[1.7]">
        <div className="flex justify-between border-b border-rule-soft px-3 py-1 text-[11px] text-graphite-faint">
          <span>jsx</span>
        </div>
        <pre className="overflow-x-auto px-3 py-2">
          <span className="text-indigo">app</span>.<span className="text-marko">use</span>(
          <span className="text-indigo">helmet</span>({'{'}
          {'\n'}
          {'  '}contentSecurityPolicy: <span className="text-client">false</span>,{'\n'}
          {'}'}));{'\n'}
          <span className="text-indigo">app</span>.<span className="text-marko">use</span>(
          <span className="text-indigo">cors</span>({'{'} credentials:{' '}
          <span className="text-client">true</span> {'}'}));
        </pre>
      </div>
      <p className="mt-4 flex items-center gap-2 text-[13px] text-graphite-soft">
        <span className="rounded bg-ana px-1.5 text-[11px] font-medium text-night">Ana</span>
        and
        <span className="rounded bg-marko px-1.5 text-[11px] font-medium text-white">Marko</span>
        are editing. Saved a moment ago.
      </p>
    </SceneFrame>
  );
}

function PortalScene() {
  const items = [
    { title: 'Launch plan', who: 'Client', internal: false },
    { title: 'Budget and margins', who: 'Internal', internal: true },
    { title: 'Approve homepage copy', who: 'Client task', internal: false },
    { title: 'Freelancer contracts', who: 'Private', internal: true },
    { title: 'Brand guidelines.pdf', who: 'Shared file', internal: false },
  ];
  return (
    <div className="grid h-full sm:grid-cols-2">
      <SceneFrame title="What your team sees">
        <ul className="flex flex-col gap-2 text-[14px]">
          {items.map((item) => (
            <li key={item.title} className="flex items-center justify-between gap-2">
              <span className="truncate">{item.title}</span>
              <span
                className={cn(
                  'shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium',
                  item.internal ? 'bg-plaster-deep text-graphite-soft' : 'bg-marko-wash text-marko',
                )}
              >
                {item.who}
              </span>
            </li>
          ))}
        </ul>
      </SceneFrame>
      <div className="border-t border-rule-soft bg-plaster/50 sm:border-l sm:border-t-0">
        <SceneFrame title="What Acme sees in their portal">
          <ul className="flex flex-col gap-2 text-[14px]">
            {items.map((item) => (
              <li
                key={item.title}
                className={cn('flex items-center gap-2', item.internal && 'text-graphite-faint/70')}
              >
                {item.internal ? (
                  <EyeOff className="size-3.5 shrink-0" aria-label="Hidden" />
                ) : (
                  <Eye className="size-3.5 shrink-0 text-marko" aria-label="Visible" />
                )}
                <span className={cn('truncate', item.internal && 'line-through')}>
                  {item.title}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[13px] leading-relaxed text-graphite-soft">
            Hidden on the server, not just in the interface. A client’s request for an internal page
            gets the same answer as a page that doesn’t exist.
          </p>
        </SceneFrame>
      </div>
    </div>
  );
}

function TasksScene() {
  const columns = [
    {
      name: 'To do',
      cards: [
        ['Redirects from old URLs', 'M'],
        ['Approve homepage copy', 'I'],
      ],
    },
    { name: 'In progress', cards: [['Mobile layouts', 'A']] },
    {
      name: 'Done',
      cards: [
        ['Sitemap', 'M'],
        ['Kickoff call', 'A'],
      ],
    },
  ] as const;
  const tone = { A: 'bg-ana text-night', M: 'bg-marko text-white', I: 'bg-client text-white' };
  return (
    <SceneFrame title="Website redesign / Tasks">
      <div className="grid gap-3 sm:grid-cols-3">
        {columns.map((column) => (
          <div key={column.name} className="rounded-lg bg-plaster/70 p-2.5">
            <p className="px-1 pb-2 text-[12px] text-graphite-faint">
              {column.name} <span className="tabular-nums">{column.cards.length}</span>
            </p>
            <ul className="flex flex-col gap-2">
              {column.cards.map(([title, who]) => (
                <li
                  key={title}
                  className="rounded-md border border-rule-soft bg-paper px-2.5 py-2 text-[13px] leading-snug"
                >
                  {title}
                  <span className="mt-2 flex items-center justify-between">
                    {who === 'I' ? (
                      <span className="rounded bg-marko-wash px-1 text-[10.5px] text-marko">
                        Client can see
                      </span>
                    ) : (
                      <span />
                    )}
                    <span
                      className={cn(
                        'grid size-5 place-items-center rounded-full text-[10px] font-semibold',
                        tone[who],
                      )}
                    >
                      {who}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </SceneFrame>
  );
}

function MoneyScene() {
  return (
    <div className="grid h-full sm:grid-cols-[1fr_1.1fr]">
      <SceneFrame title="Time this month">
        <ul className="flex flex-col gap-2.5 text-[14px]">
          {[
            ['Homepage design', '6h 30m'],
            ['Mobile layouts', '3h 15m'],
            ['Client call', '0h 45m'],
            ['Copy edits', '2h 00m'],
          ].map(([what, time]) => (
            <li key={what} className="flex justify-between gap-3">
              <span className="truncate">{what}</span>
              <span className="tabular-nums text-graphite-soft">{time}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-center gap-1.5 rounded-md bg-marko-wash px-2 py-1.5 text-[13px] text-marko">
          <Clock className="size-3.5" aria-hidden />
          Timer running, 0:42:10
        </p>
      </SceneFrame>
      <div className="border-t border-rule-soft bg-plaster/50 sm:border-l sm:border-t-0">
        <SceneFrame title="INV-0042, draft">
          <div className="rounded-lg border border-rule-soft bg-paper p-4 text-[13px] shadow-sm">
            <div className="flex justify-between">
              <span className="font-display text-[15px] font-semibold">Studio Nord</span>
              <span className="text-graphite-faint">Due 14 Dec</span>
            </div>
            <p className="mt-0.5 text-graphite-faint">to Acme Inc, VAT HR12345678901</p>
            <ul className="mt-3 flex flex-col gap-1.5 border-t border-rule-soft pt-3">
              <li className="flex justify-between gap-2">
                <span>Website redesign, 12.5 h at €60</span>
                <span className="tabular-nums">€750.00</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Hosting, December</span>
                <span className="tabular-nums">€40.00</span>
              </li>
            </ul>
            <div className="mt-3 flex flex-col gap-1 border-t border-rule-soft pt-3 tabular-nums">
              <span className="flex justify-between text-graphite-soft">
                <span>Tax (25%)</span>
                <span>€197.50</span>
              </span>
              <span className="flex justify-between font-display text-[17px] font-semibold">
                <span>Total</span>
                <span>€987.50</span>
              </span>
            </div>
          </div>
        </SceneFrame>
      </div>
    </div>
  );
}

function FilesScene() {
  return (
    <SceneFrame title="Website redesign / Docs">
      <div className="flex items-center gap-2 rounded-lg border border-indigo/50 bg-paper px-3 py-2 text-[14px] shadow-[0_0_0_3px_theme(colors.indigo.wash)]">
        <Search className="size-4 text-graphite-faint" aria-hidden />
        <span>logo</span>
      </div>
      <p className="mt-2 text-[12.5px] text-graphite-faint">1 of 9 documents match</p>
      <ul className="mt-3 overflow-hidden rounded-lg border border-rule-soft text-[14px]">
        <li className="flex items-center gap-2 border-b border-rule-soft px-3 py-2">
          <FolderTree className="size-3.5 text-graphite-faint" aria-hidden />
          Brand guidelines
          <span className="ml-auto text-[12px] tabular-nums text-graphite-faint">3</span>
        </li>
        <li className="flex items-center gap-2 bg-indigo-wash/50 px-3 py-2 pl-9">
          <FileText className="size-3.5 text-graphite-faint" aria-hidden />
          <span>
            <mark className="rounded-sm bg-indigo-wash px-0.5 text-indigo-deep">Logo</mark> files
          </span>
          <span className="ml-auto flex items-center gap-1 rounded-md bg-plaster-deep px-1.5 text-[11px] text-graphite-soft">
            <Lock className="size-3" aria-hidden /> Internal
          </span>
        </li>
      </ul>
      <div className="mt-5 flex flex-wrap gap-2 text-[12.5px] text-graphite-soft">
        <span className="flex items-center gap-1.5 rounded-md border border-dashed border-rule px-2.5 py-1.5">
          <Upload className="size-3.5" aria-hidden /> Drop .md files here to import
        </span>
        <span className="flex items-center gap-1.5 rounded-md border border-rule-soft px-2.5 py-1.5">
          <Globe className="size-3.5" aria-hidden /> Public link with password
        </span>
        <span className="flex items-center gap-1.5 rounded-md border border-rule-soft px-2.5 py-1.5">
          <Users className="size-3.5" aria-hidden /> Shared with client
        </span>
      </div>
    </SceneFrame>
  );
}
