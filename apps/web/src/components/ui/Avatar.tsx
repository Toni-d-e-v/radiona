import { cn } from '@/lib/cn';

const SIZES = {
  sm: 'size-5 text-label',
  md: 'size-6 text-label',
  lg: 'size-8 text-meta',
} as const;

/** Deterministic tint per person, so the same face keeps the same colour. */
const TINTS = [
  'bg-accent-weak text-accent-ink',
  'bg-ok/15 text-ok',
  'bg-info/15 text-info',
  'bg-warn/15 text-warn',
  'bg-vis-internal/20 text-vis-internal',
  'bg-vis-client/20 text-vis-client',
] as const;

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function tintOf(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 997;
  return TINTS[hash % TINTS.length]!;
}

/**
 * A person. `null` renders the unassigned placeholder rather than disappearing —
 * an empty cell reads as "no column", a dashed circle reads as "nobody yet".
 */
export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name: string | null | undefined;
  /** Their photo, when they've added one. */
  src?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  if (!name) {
    return (
      <span
        title="Unassigned"
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong text-ink-subtle',
          SIZES[size],
          className,
        )}
      >
        <span className="sr-only">Unassigned</span>
      </span>
    );
  }

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        title={name}
        className={cn('shrink-0 rounded-full object-cover', SIZES[size], className)}
      />
    );
  }

  return (
    <span
      title={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        SIZES[size],
        tintOf(name),
        className,
      )}
    >
      <span aria-hidden>{initialsOf(name)}</span>
      <span className="sr-only">{name}</span>
    </span>
  );
}

/** Overlapping stack, for presence and member lists. */
export function AvatarGroup({
  names,
  max = 4,
  size = 'md',
  className,
}: {
  names: string[];
  max?: number;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;

  return (
    <span className={cn('inline-flex items-center', className)}>
      {shown.map((name, index) => (
        <Avatar
          key={`${name}-${index}`}
          name={name}
          size={size}
          className={cn('ring-2 ring-surface', index > 0 && '-ml-1.5')}
        />
      ))}
      {extra > 0 ? (
        <span
          className={cn(
            '-ml-1.5 inline-flex items-center justify-center rounded-full bg-surface-sunken font-semibold text-ink-muted ring-2 ring-surface',
            SIZES[size],
          )}
        >
          +{extra}
        </span>
      ) : null}
    </span>
  );
}
