'use client';

import { useFormAction } from '@/lib/use-form-action';
import { useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { createTaskAction } from '@/server/task-actions';
import { Input } from '@/components/ui';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';
import { cn } from '@/lib/cn';

/**
 * Inline task composer.
 *
 * Sits at the foot of the list like a new row rather than as a permanently
 * expanded form above it, and keeps focus after submitting so a backlog can be
 * typed in one pass: type, Enter, type, Enter.
 */
export function CreateTaskForm({ projectId }: { projectId: string }) {
  const [state, form, pending] = useFormAction(createTaskAction);
  // Success is self-evident — the new row appears — so stay quiet and only
  // surface failures.
  useRefreshOnSuccess(state, { quiet: true, toastErrors: true });
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!state.ok) return;
    formRef.current?.reset();
    inputRef.current?.focus();
  }, [state]);

  return (
    <form
      ref={formRef}
      {...form}
      className={cn(
        'flex items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2',
        'transition-colors focus-within:border-accent/50 hover:border-line-strong',
      )}
    >
      <input type="hidden" name="projectId" value={projectId} />
      <Plus className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
      <Input
        ref={inputRef}
        name="title"
        required
        // Read-only rather than disabled: a disabled input loses focus.
        readOnly={pending}
        placeholder="Add a task and press Enter…"
        aria-label="New task"
        className="h-7 border-0 bg-transparent px-0 hover:border-0 focus:border-0"
      />
    </form>
  );
}
