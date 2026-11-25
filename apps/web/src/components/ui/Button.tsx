import { Slot } from './Slot';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'destructive';
type Size = 'sm' | 'md' | 'lg';

const base =
  'inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded font-medium ' +
  'transition-colors disabled:pointer-events-none disabled:opacity-50 ' +
  '[&_svg]:size-4 [&_svg]:shrink-0';

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-accent-fg hover:bg-accent/90 active:bg-accent/80',
  secondary:
    'border border-line-strong bg-surface text-ink hover:bg-surface-sunken active:bg-surface-sunken',
  ghost: 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
  // `danger` is the quiet destructive affordance for row actions and menus.
  danger:
    'border border-line-strong bg-surface text-danger hover:bg-danger/10 hover:border-danger/30',
  // `destructive` is the committing action inside a confirmation. It must read as
  // the primary button of that dialog, which the bordered `danger` never did.
  destructive: 'bg-danger text-accent-fg hover:bg-danger/90 active:bg-danger/80',
};

const sizes: Record<Size, string> = {
  sm: 'h-7 px-2 text-meta font-medium',
  md: 'h-8 px-3 text-ui',
  lg: 'h-9 px-4 text-ui',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Render the child element instead of a <button> (e.g. a Link). */
  asChild?: boolean;
}

/**
 * NOTE: `type` is deliberately NOT defaulted. A `<button>` inside a form
 * natively defaults to `type="submit"`, and overriding that to "button" silently
 * breaks every form action — the button renders and hovers but does nothing.
 * Buttons that must not submit pass `type="button"` explicitly.
 */
export function Button({
  className,
  variant = 'secondary',
  size = 'md',
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(base, variants[variant], sizes[size], className)} {...props} />;
}
