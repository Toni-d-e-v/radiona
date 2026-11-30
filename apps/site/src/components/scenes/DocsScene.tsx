'use client';

import { Check, Clipboard, Download, FileDown, FileText, Upload } from 'lucide-react';
import { cn } from '@/lib';
import { AppWindow, DocRail, type Beat, Pointer, typed, useAnchors, useBeatTime } from './kit';

const RAW = [
  '### Security headers',
  '',
  '```jsx \\',
  'app.use(helmet({ \\',
  '  contentSecurityPolicy: false \\',
  '}));',
  '```',
];
const LINE = 'Rate limits come next, Marko is on it.';

export const DOCS_BEATS: Beat[] = [
  { text: 'Paste straight from Notion', from: 0, to: 2400 },
  { text: 'Write together, live', from: 2400, to: 6900 },
  { text: 'Take it back out as Markdown', from: 6900, to: 9300 },
];

/** Paste from Notion becomes real formatting; a teammate writes; Export hands back Markdown. */
export function DocsScene({ beat }: { beat: number }) {
  const t = useBeatTime(DOCS_BEATS, beat);
  const pasted = t >= 1300;
  const converted = t >= 2300;
  const menu = t >= 7600 && t < 8500;
  const downloaded = t >= 8500;
  const phase = !pasted ? 0 : !converted ? 1 : t < 7000 ? 2 : 3;
  const { stage, anchor, at } = useAnchors([phase, menu]);

  const pointer =
    t < 1300
      ? at('body', 0.3, 0.2)
      : t < 7000
        ? at('body', 0.85, 0.1)
        : t < 7600
          ? at('export')
          : at('md');

  return (
    <AppWindow crumb="Acme Inc / Website redesign / API notes" stageRef={stage}>
      <div className="flex h-full">
        <DocRail
          active="API notes"
          items={[
            { title: 'Project brief' },
            { title: 'Launch plan' },
            { title: 'API notes' },
            { title: 'Brand guidelines' },
            { title: 'Logo files', depth: 1 },
            { title: 'Meeting notes' },
          ]}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-display text-[22px] font-semibold tracking-[-0.02em]">API notes</h4>
            <span className="relative flex gap-1.5 text-[12px] text-graphite-soft">
              <span className="flex items-center gap-1 rounded-md border border-rule-soft px-2 py-1">
                <Upload className="size-3" aria-hidden /> Import
              </span>
              <span
                ref={anchor('export')}
                className={cn(
                  'flex items-center gap-1 rounded-md border px-2 py-1 transition-colors',
                  menu ? 'border-indigo/50 bg-indigo-wash text-graphite' : 'border-rule-soft',
                )}
              >
                <FileDown className="size-3" aria-hidden /> Export
              </span>
              {menu ? (
                <span className="absolute right-0 top-8 z-20 w-40 animate-rise rounded-lg border border-rule bg-paper py-1 text-[12.5px] text-graphite shadow-lg">
                  <span
                    ref={anchor('md')}
                    className="flex items-center gap-1.5 bg-plaster px-2.5 py-1.5"
                  >
                    <FileText className="size-3.5 text-graphite-faint" /> Markdown (.md)
                  </span>
                  <span className="flex items-center gap-1.5 px-2.5 py-1.5">
                    <FileText className="size-3.5 text-graphite-faint" /> HTML (.html)
                  </span>
                </span>
              ) : null}
            </span>
          </div>

          <div ref={anchor('body')} className="relative min-h-[13rem] flex-1">
            {!pasted ? (
              <div className="absolute right-0 top-0 w-60 animate-rise rounded-lg border border-rule bg-paper p-3 text-[12px] shadow-lg">
                <p className="mb-2 flex items-center gap-1.5 text-graphite-faint">
                  <Clipboard className="size-3.5" aria-hidden /> Copied from Notion
                </p>
                <pre className="whitespace-pre-wrap font-mono text-[11px] leading-[1.6] text-graphite-soft">
                  {RAW.join('\n')}
                </pre>
              </div>
            ) : null}

            {pasted && !converted ? (
              <pre className="animate-fade whitespace-pre-wrap font-mono text-[12px] leading-[1.7] text-graphite-faint">
                {RAW.join('\n')}
              </pre>
            ) : null}

            {converted ? (
              <div className="animate-fade">
                <p className="font-display text-[17px] font-semibold">Security headers</p>
                <div className="mt-2 overflow-hidden rounded-lg border border-rule-soft bg-plaster/60 font-mono text-[12.5px] leading-[1.7]">
                  <div className="border-b border-rule-soft px-3 py-1 text-[11px] text-graphite-faint">
                    jsx
                  </div>
                  <pre className="overflow-x-auto px-3 py-2">
                    <span className="text-indigo">app</span>.<span className="text-marko">use</span>
                    (<span className="text-indigo">helmet</span>({'{'}
                    {'\n'}
                    {'  '}contentSecurityPolicy: <span className="text-client">false</span>
                    {'\n'}
                    {'}'}));
                  </pre>
                </div>
                <p className="relative mt-3 text-[14px]">
                  {typed(LINE, t, 4300, 6600)}
                  {t >= 4200 && t < 7600 ? (
                    <span className="relative inline-block h-[1.1em] w-0 align-[-0.15em]">
                      <span className="absolute inset-y-0 left-0 w-[2px] bg-marko" />
                      <span className="absolute -top-[1.05em] left-0 whitespace-nowrap rounded-[3px] rounded-bl-none bg-marko px-1 text-[10px] font-medium leading-[1.4] text-white">
                        Marko
                      </span>
                    </span>
                  ) : null}
                </p>
              </div>
            ) : null}

            {converted && t < 4200 ? (
              <span className="absolute bottom-0 left-0 flex animate-rise items-center gap-1.5 rounded-md bg-night px-2.5 py-1.5 text-[12px] text-white">
                <Check className="size-3.5" aria-hidden /> Pasted as Markdown
              </span>
            ) : null}
            {downloaded ? (
              <span className="absolute bottom-0 left-0 flex animate-rise items-center gap-1.5 rounded-md border border-rule bg-paper px-2.5 py-1.5 text-[12px] shadow-sm">
                <Download className="size-3.5 text-indigo" aria-hidden /> api-notes.md downloaded
              </span>
            ) : null}
          </div>
        </div>
      </div>
      <Pointer
        to={pointer}
        who="you"
        label="You"
        visible={t < 1500 || (t > 7000 && t < 8700)}
        pressed={(t > 1100 && t < 1300) || (t > 8300 && t < 8500)}
      />
    </AppWindow>
  );
}
