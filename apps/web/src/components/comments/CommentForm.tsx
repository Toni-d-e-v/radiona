'use client';

import { useEffect, useRef, useState } from 'react';
import { CornerDownRight } from 'lucide-react';
import { createCommentAction } from '@/server/comment-actions';
import { Button, FormMessage, Textarea } from '@/components/ui';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

interface Target {
  entityType: 'page' | 'task';
  entityId: string;
  parentCommentId?: string;
}

export function CommentForm({
  entityType,
  entityId,
  parentCommentId,
  onDone,
}: Target & { onDone?: () => void }) {
  const [state, form, pending] = useFormAction(createCommentAction);
  useRefreshOnSuccess(state);
  const ref = useRef<HTMLFormElement>(null);
  const done = useRef(onDone);

  useEffect(() => {
    if (!state.ok) return;
    ref.current?.reset();
    done.current?.();
  }, [state]);

  return (
    <form ref={ref} {...form} className="flex flex-col gap-2">
      <input type="hidden" name="entityType" value={entityType} />
      <input type="hidden" name="entityId" value={entityId} />
      {parentCommentId ? (
        <input type="hidden" name="parentCommentId" value={parentCommentId} />
      ) : null}
      <Textarea
        name="body"
        rows={parentCommentId ? 2 : 3}
        required
        maxLength={10000}
        autoFocus={Boolean(parentCommentId)}
        aria-label={parentCommentId ? 'Reply' : 'Comment'}
        placeholder={
          parentCommentId
            ? 'Write a reply…'
            : 'Write a comment… mention someone with @their@email.com'
        }
      />
      <FormMessage error={state.error} />
      <div className="flex items-center justify-end gap-3">
        {!parentCommentId ? (
          <p className="mr-auto text-xs text-ink-subtle">
            Mentioned people get an email and a notification.
          </p>
        ) : null}
        {onDone ? (
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Posting…' : parentCommentId ? 'Post reply' : 'Comment'}
        </Button>
      </div>
    </form>
  );
}

export function ReplyForm(props: Required<Target>) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 pl-8">
      {open ? (
        <CommentForm {...props} onDone={() => setOpen(false)} />
      ) : (
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
          <CornerDownRight />
          Reply
        </Button>
      )}
    </div>
  );
}
