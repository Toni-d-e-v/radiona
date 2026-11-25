import { Globe, Lock, UserRound, Users } from 'lucide-react';
import type { Visibility } from '@radiona/shared';
import { cn } from '@/lib/cn';

/**
 * The visibility ladder as one chip.
 *
 * It replaces the four-segment gauge: exposure is a single fact, and a bar chart
 * of one datum was noise in every row it appeared in. The icon carries the
 * meaning, the tint carries the ladder position, and the label is always present
 * unless the row is genuinely too tight — colour alone never encodes it.
 */
const LEVELS: Record<
  Visibility,
  { label: string; who: string; icon: typeof Lock; className: string }
> = {
  private: {
    label: 'Private',
    who: 'Only you, plus owners and admins',
    icon: Lock,
    className: 'bg-vis-private/15 text-vis-private',
  },
  internal: {
    label: 'Internal',
    who: 'Your team on this project',
    icon: Users,
    className: 'bg-vis-internal/15 text-vis-internal',
  },
  client: {
    label: 'Client',
    who: 'Your team and the client',
    icon: UserRound,
    className: 'bg-vis-client/15 text-vis-client',
  },
  public: {
    label: 'Public',
    who: 'Anyone with the link',
    icon: Globe,
    className: 'bg-vis-public/15 text-vis-public',
  },
};

export function VisibilityChip({
  visibility,
  compact = false,
  className,
}: {
  visibility: Visibility;
  /** Icon only — still exposes the full sentence to assistive tech. */
  compact?: boolean;
  className?: string;
}) {
  const level = LEVELS[visibility];
  const Icon = level.icon;

  return (
    <span
      title={`${level.label} — ${level.who}`}
      className={cn(
        'inline-flex items-center gap-1 rounded-sm font-medium',
        compact ? 'size-5 justify-center' : 'px-1.5 py-0.5 text-label tracking-normal',
        level.className,
        className,
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      {compact ? null : <span aria-hidden>{level.label}</span>}
      <span className="sr-only">
        Visibility: {level.label}. {level.who}.
      </span>
    </span>
  );
}
