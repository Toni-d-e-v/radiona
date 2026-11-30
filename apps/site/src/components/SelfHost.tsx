'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Database, HardDrive, Mail, Radio, Server } from 'lucide-react';
import { useReducedMotion } from './scenes/kit';
import { GITHUB_URL, LICENSE_URL, SELF_HOST_GUIDE, cn } from '@/lib';

type Line = { kind: 'cmd'; text: string } | { kind: 'out'; text: string; tone?: 'ok' | 'dim' };

const COMMANDS = [
  `git clone ${GITHUB_URL}.git`,
  'cd radiona && cp .env.example .env',
  'docker compose -f docker/docker-compose.yml up -d',
];

const SCRIPT: Line[] = [
  { kind: 'cmd', text: COMMANDS[0]! },
  { kind: 'out', text: "Cloning into 'radiona'… done.", tone: 'dim' },
  { kind: 'cmd', text: COMMANDS[1]! },
  { kind: 'out', text: '# set your domain and three secrets in .env', tone: 'dim' },
  { kind: 'cmd', text: COMMANDS[2]! },
  { kind: 'out', text: '✔ Container docker-postgres-1  Healthy', tone: 'ok' },
  { kind: 'out', text: '✔ Container docker-collab-1    Started', tone: 'ok' },
  { kind: 'out', text: '✔ Container docker-web-1       Started', tone: 'ok' },
  { kind: 'out', text: 'Open http://localhost:3000 and create the owner account.' },
];

/** Types the commands, prints what Docker says, waits, and starts again. */
function useTerminal(root: React.RefObject<HTMLElement | null>) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  const [chars, setChars] = useState(0);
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
    if (reduced) {
      setShown(SCRIPT.length);
      return;
    }
    if (!seen) return;
    const line = SCRIPT[shown];
    let id: number;
    if (!line) {
      id = window.setTimeout(() => {
        setShown(0);
        setChars(0);
      }, 2500);
    } else if (line.kind === 'cmd' && chars < line.text.length) {
      id = window.setTimeout(() => setChars((c) => c + 2), 28);
    } else {
      id = window.setTimeout(
        () => {
          setShown((s) => s + 1);
          setChars(0);
        },
        line.kind === 'cmd' ? 450 : line.tone === 'ok' ? 380 : 650,
      );
    }
    return () => window.clearTimeout(id);
  }, [reduced, seen, shown, chars]);

  return { shown, chars, typing: !reduced && shown < SCRIPT.length };
}

function Terminal() {
  const root = useRef<HTMLDivElement>(null);
  const { shown, chars, typing } = useTerminal(root);
  const [copied, setCopied] = useState(false);

  return (
    <div
      ref={root}
      className="flex h-full min-h-[24rem] flex-col overflow-hidden rounded-[18px] bg-night text-[13.5px] text-[#D9DCE1] shadow-[0_30px_60px_-35px_rgba(28,31,37,0.6)]"
    >
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-2.5 text-[12px] text-[#8B919B]">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
        </span>
        <span>you@your-server</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(COMMANDS.join('\n')).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            });
          }}
          className="ml-auto flex items-center gap-1.5 rounded-md px-2 py-1 text-[#C7CBD2] transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy commands'}
        </button>
      </div>
      {/* The full script for screen readers; the animation is for eyes only. */}
      <pre className="sr-only">{COMMANDS.join('\n')}</pre>
      <div aria-hidden className="flex-1 overflow-hidden px-5 py-4 font-mono leading-[1.85]">
        {SCRIPT.slice(0, Math.min(shown + 1, SCRIPT.length)).map((line, i) => {
          const live = i === shown;
          if (line.kind === 'cmd') {
            return (
              <div key={i} className="whitespace-pre-wrap break-all">
                <span className="text-[#8B83FF]">$ </span>
                {live ? line.text.slice(0, chars) : line.text}
                {live && typing ? (
                  <span className="ml-px inline-block h-[1.05em] w-[0.55em] translate-y-[0.15em] animate-blink bg-[#D9DCE1]" />
                ) : null}
              </div>
            );
          }
          if (live && typing) return null;
          return (
            <div
              key={i}
              className={cn(
                'animate-fade whitespace-pre-wrap',
                line.tone === 'ok' && 'text-[#7FD3B4]',
                line.tone === 'dim' && 'text-[#7D8390]',
                !line.tone && 'text-white',
              )}
            >
              {line.text}
            </div>
          );
        })}
        {!typing ? (
          <div>
            <span className="text-[#8B83FF]">$ </span>
            <span className="inline-block h-[1.05em] w-[0.55em] translate-y-[0.15em] animate-blink bg-[#D9DCE1]" />
          </div>
        ) : null}
      </div>
    </div>
  );
}

const STACK = [
  { Icon: Server, name: 'radiona', note: 'the app, port 3000' },
  { Icon: Radio, name: 'Live editing', note: 'websockets, port 1234' },
  { Icon: Database, name: 'PostgreSQL 16', note: 'everything you write' },
  { Icon: HardDrive, name: 'Uploads', note: 'disk, or any S3 bucket' },
];

/** Install, what runs where, and what it costs, as one bento row. */
export function SelfHost() {
  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
      <div className="lg:col-span-7 lg:row-span-2">
        <Terminal />
      </div>

      <div className="rounded-[18px] border border-rule bg-paper p-6 lg:col-span-5">
        <p className="font-display text-[19px] font-semibold tracking-[-0.01em]">
          Everything runs on your server
        </p>
        <div className="mt-4 rounded-xl border border-dashed border-rule p-3">
          <ul className="grid grid-cols-2 gap-2">
            {STACK.map(({ Icon, name, note }) => (
              <li key={name} className="rounded-lg bg-plaster px-3 py-2.5">
                <span className="flex items-center gap-1.5 text-[13.5px] font-medium">
                  <Icon className="size-3.5 text-indigo" aria-hidden />
                  {name}
                </span>
                <span className="mt-0.5 block text-[12px] text-graphite-faint">{note}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[13px] text-graphite-soft">
          <Mail className="size-3.5" aria-hidden /> Email goes out through your own SMTP.
        </p>
      </div>

      <div className="flex flex-col justify-between gap-6 rounded-[18px] bg-indigo p-6 text-white lg:col-span-5">
        <div>
          <p className="font-display text-[26px] font-semibold leading-tight tracking-[-0.02em]">
            No seats. No plans. No trial that ends.
          </p>
          <p className="mt-2 text-[15px] leading-relaxed text-white/80">
            Free under AGPL-3.0, for 3 people or 300. You pay for your server, nothing else.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14.5px]">
          <a href={SELF_HOST_GUIDE} className="font-medium underline-offset-4 hover:underline">
            Self-hosting guide
          </a>
          <a
            href={LICENSE_URL}
            className="text-white/80 underline-offset-4 hover:text-white hover:underline"
          >
            Read the license
          </a>
        </div>
      </div>
    </div>
  );
}
