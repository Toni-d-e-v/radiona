import type { Visibility } from '@radiona/shared';
import { cn } from '@/lib/cn';

/**
 * The visibility ladder, made legible at a glance.
 *
 * radiona's whole security model is `private → internal → client → public`, so
 * exposure gets a consistent four-segment gauge everywhere it's decided: page
 * rows, the page header, share controls, and the portal. More filled segments =
 * more people can see it.
 */
const LEVELS: Record<
  Visibility,
  { step: 1 | 2 | 3 | 4; label: string; who: string; bar: string; text: string }
> = {
  private: {
    step: 1,
    label: 'Private',
    who: 'Only you, plus owners and admins',
    bar: 'bg-vis-private',
    text: 'text-vis-private',
  },
  internal: {
    step: 2,
    label: 'Internal',
    who: 'Your team on this project',
    bar: 'bg-vis-internal',
    text: 'text-vis-internal',
  },
  client: {
    step: 3,
    label: 'Client',
    who: 'Your team and the client',
    bar: 'bg-vis-client',
    text: 'text-vis-client',
  },
  public: {
    step: 4,
    label: 'Public',
    who: 'Anyone with the link',
    bar: 'bg-vis-public',
    text: 'text-vis-public',
  },
};

export function VisibilityGauge({
  visibility,
  showLabel = true,
  className,
}: {
  visibility: Visibility;
  showLabel?: boolean;
  className?: string;
}) {
  const level = LEVELS[visibility];
  return (
    <span
      className={cn('inline-flex items-center gap-1.5', className)}
      title={`${level.label} — ${level.who}`}
    >
      <span aria-hidden className="inline-flex items-center gap-[2px]">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-2.5 w-[3px] rounded-[1px]',
              segment <= level.step ? level.bar : 'bg-line-strong/50',
            )}
          />
        ))}
      </span>
      {showLabel ? (
        <span className={cn('text-[0.6875rem] font-medium', level.text)}>{level.label}</span>
      ) : null}
      <span className="sr-only">
        Visibility: {level.label}. {level.who}.
      </span>
    </span>
  );
}

/**
 * Two-state variant for tasks, which are exposed by `client_visible` rather
 * than the full ladder. Reads as the same instrument.
 */
export function ClientVisibleGauge({
  visible,
  showLabel = true,
  className,
}: {
  visible: boolean;
  showLabel?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn('inline-flex items-center gap-1.5', className)}
      title={visible ? 'Shared with the client' : 'Internal to your team'}
    >
      <span aria-hidden className="inline-flex items-center gap-[2px]">
        <span
          className={cn(
            'h-2.5 w-[3px] rounded-[1px]',
            visible ? 'bg-vis-client' : 'bg-vis-internal',
          )}
        />
        <span
          className={cn(
            'h-2.5 w-[3px] rounded-[1px]',
            visible ? 'bg-vis-client' : 'bg-line-strong/50',
          )}
        />
      </span>
      {showLabel ? (
        <span
          className={cn(
            'text-[0.6875rem] font-medium',
            visible ? 'text-vis-client' : 'text-ink-subtle',
          )}
        >
          {visible ? 'Client' : 'Internal'}
        </span>
      ) : null}
      <span className="sr-only">
        {visible ? 'Shared with the client' : 'Internal to your team'}
      </span>
    </span>
  );
}

export const VISIBILITY_LABELS = LEVELS;
