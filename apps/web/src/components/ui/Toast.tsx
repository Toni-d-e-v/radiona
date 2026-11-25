'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/cn';

type ToastTone = 'ok' | 'error' | 'info';

export interface ToastOptions {
  /** Optional single action, e.g. Undo. Closes the toast when invoked. */
  action?: { label: string; onAction: () => void };
  /** Milliseconds before auto-dismiss. Errors default to staying longer. */
  duration?: number;
}

interface ToastRecord extends ToastOptions {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastApi {
  ok: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: ToastOptions) => void;
  info: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/**
 * Every mutation in the app reports its outcome here. A silent success is
 * indistinguishable from a dead button, which is the single biggest reason an
 * interface feels broken — so actions announce themselves, once, and get out of
 * the way.
 */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}

const TONES: Record<ToastTone, { icon: typeof CheckCircle2; className: string }> = {
  ok: { icon: CheckCircle2, className: 'text-ok' },
  error: { icon: AlertCircle, className: 'text-danger' },
  info: { icon: Info, className: 'text-info' },
};

const DEFAULT_DURATION: Record<ToastTone, number> = { ok: 3200, error: 6000, info: 4000 };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback((tone: ToastTone, message: string, options?: ToastOptions) => {
    const id = nextId.current++;
    setToasts((current) => {
      // Identical back-to-back messages collapse instead of stacking up.
      const deduped = current.filter(
        (toast) => !(toast.tone === tone && toast.message === message),
      );
      return [...deduped, { id, tone, message, ...options }].slice(-4);
    });
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      ok: (message, options) => push('ok', message, options),
      error: (message, options) => push('error', message, options),
      info: (message, options) => push('info', message, options),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        // `polite` so a stream of saves never interrupts what the user is doing.
        aria-live="polite"
        aria-relevant="additions"
        className="pointer-events-none fixed bottom-4 left-1/2 z-[100] flex w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-2"
      >
        {toasts.map((toast) => (
          <ToastRow key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastRow({ toast, onDismiss }: { toast: ToastRecord; onDismiss: (id: number) => void }) {
  const { icon: Icon, className } = TONES[toast.tone];
  const duration = toast.duration ?? DEFAULT_DURATION[toast.tone];

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), duration);
    return () => window.clearTimeout(timer);
  }, [toast.id, duration, onDismiss]);

  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'pointer-events-auto flex items-center gap-2.5 rounded-lg border border-line',
        'animate-pop-in bg-surface-raised px-3 py-2.5 shadow-pop',
      )}
    >
      <Icon className={cn('size-4 shrink-0', className)} aria-hidden />
      <p className="min-w-0 flex-1 text-ui text-ink [overflow-wrap:anywhere]">{toast.message}</p>

      {toast.action ? (
        <button
          type="button"
          onClick={() => {
            toast.action?.onAction();
            onDismiss(toast.id);
          }}
          className="shrink-0 rounded px-1.5 py-0.5 text-ui font-medium text-accent-ink transition-colors hover:bg-accent-weak"
        >
          {toast.action.label}
        </button>
      ) : null}

      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="shrink-0 rounded p-0.5 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
