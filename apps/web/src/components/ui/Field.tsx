import { cn } from '@/lib/cn';

const control =
  'w-full rounded border border-line-strong bg-canvas text-ink placeholder:text-ink-subtle ' +
  'transition-colors hover:border-ink-subtle focus:border-accent focus:outline-none focus-visible:ring-offset-0 ' +
  'disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:text-ink-subtle';

const controlSize = 'h-8 px-2.5 text-ui';

// `ComponentPropsWithRef` so callers can hold a ref (focus management in the
// task composer, for one) — React 19 passes `ref` through as a normal prop.
export function Input({ className, ...props }: React.ComponentPropsWithRef<'input'>) {
  return <input className={cn(control, controlSize, className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentPropsWithRef<'textarea'>) {
  return <textarea className={cn(control, 'px-2.5 py-2 text-ui', className)} {...props} />;
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(control, controlSize, 'cursor-pointer appearance-none pr-7', className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='none' stroke='%23888' stroke-width='1.5'%3E%3Cpath d='m3 4.5 3 3 3-3'/%3E%3C/svg%3E\")",
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 0.5rem center',
      }}
      {...props}
    />
  );
}

export function Checkbox({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="checkbox"
      className={cn(
        'size-3.5 cursor-pointer rounded-sm border-line text-accent-ink accent-accent',
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-xs font-medium text-ink-muted', className)} {...props} />;
}

/**
 * Label + control + optional hint/error, stacked.
 *
 * The hint sits outside the `<label>`: inside it, it became part of the field's
 * name, so a screen reader announced "New password At least 8 characters".
 */
export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label className="flex flex-col gap-1.5">
        {label ? <span className="text-meta font-medium text-ink-muted">{label}</span> : null}
        {children}
      </label>
      {error ? (
        <span className="text-label font-normal text-danger">{error}</span>
      ) : hint ? (
        <span className="text-label font-normal text-ink-subtle">{hint}</span>
      ) : null}
    </div>
  );
}

/** Inline form feedback used by useActionState forms. */
export function FormMessage({ error, message }: { error?: string; message?: string }) {
  if (error)
    return (
      <p role="alert" className="text-xs text-danger [overflow-wrap:anywhere]">
        {error}
      </p>
    );
  if (message)
    return (
      <p role="status" className="text-xs text-ok [overflow-wrap:anywhere]">
        {message}
      </p>
    );
  return null;
}
