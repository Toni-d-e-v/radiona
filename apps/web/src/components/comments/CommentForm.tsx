'use client';

import { useEffect, useRef } from 'react';
import { createCommentAction } from '@/server/comment-actions';
import { Button, FormMessage, Textarea } from '@/components/ui';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

export function CommentForm({
  entityType,
  entityId,
  projectId,
}: {
  entityType: 'page' | 'task';
  entityId: string;
  projectId: string;
}) {
  const [state, action, pending] = useFormAction(createCommentAction);
  useRefreshOnSuccess(state);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state.ok]);

  return (
    <form ref={ref} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="entityType" value={entityType} />
      <input type="hidden" name="entityId" value={entityId} />
      <input type="hidden" name="projectId" value={projectId} />
      <Textarea
        name="body"
        rows={3}
        required
        placeholder="Write a comment… mention someone with @their@email.com"
      />
      <FormMessage error={state.error} />
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-ink-subtle">Mentioned people get an email and a notification.</p>
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Posting…' : 'Comment'}
        </Button>
      </div>
    </form>
  );
}
