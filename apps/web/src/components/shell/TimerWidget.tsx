'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Square } from 'lucide-react';
import { stopTimerAction } from '@/server/time-actions';
import { useAction, formDataOf } from '@/lib/use-action';
import { cn } from '@/lib/cn';

export interface RunningTimer {
  id: string;
  projectId: string;
  projectName: string;
  clientName: string;
  description: string | null;
  startedAtMs: number;
}

function elapsed(sinceMs: number): string {
  const total = Math.max(0, Math.floor((Date.now() - sinceMs) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/**
 * The running timer, in the rail, on every screen.
 *
 * Previously a running timer was only rendered on the Time tab of the project it
 * belonged to — so the only way to stop one was to remember which project it was
 * and navigate back there. A timer you can forget about is a timer that bills
 * wrong.
 */
export function TimerWidget({ timer }: { timer: RunningTimer | null }) {
  const { run, pending } = useAction();
  const [display, setDisplay] = useState(() => (timer ? elapsed(timer.startedAtMs) : ''));

  useEffect(() => {
    if (!timer) return;
    setDisplay(elapsed(timer.startedAtMs));
    const id = window.setInterval(() => setDisplay(elapsed(timer.startedAtMs)), 1000);
    return () => window.clearInterval(id);
  }, [timer]);

  if (!timer) return null;

  return (
    <div className="flex items-center gap-2 rounded-md border border-ok/30 bg-ok/[0.08] px-2 py-1.5">
      <span
        className="size-1.5 shrink-0 animate-pulse rounded-full bg-ok motion-reduce:animate-none"
        aria-hidden
      />
      <Link
        href={`/projects/${timer.projectId}/time`}
        className="min-w-0 flex-1 leading-tight"
        title={timer.description ?? `${timer.clientName} · ${timer.projectName}`}
      >
        <span className="block truncate text-meta font-medium text-ink">{timer.projectName}</span>
        <span className="block truncate text-[0.625rem] text-ink-muted">
          {timer.description || timer.clientName}
        </span>
      </Link>

      {/* Ticking seconds are decorative; the accessible value updates per minute
          via the title, not a per-second live region that would never shut up. */}
      <span className="shrink-0 tabular text-meta font-medium text-ink" aria-hidden>
        {display}
      </span>

      <button
        type="button"
        disabled={pending}
        onClick={() => {
          void run(() =>
            stopTimerAction({}, formDataOf({ back: `/projects/${timer.projectId}/time` })),
          );
        }}
        aria-label={`Stop timer on ${timer.projectName}`}
        className={cn(
          'shrink-0 rounded p-1 text-ink-muted transition-colors',
          'hover:bg-danger/10 hover:text-danger disabled:opacity-50',
        )}
      >
        <Square className="size-3.5 fill-current" aria-hidden />
      </button>
    </div>
  );
}
