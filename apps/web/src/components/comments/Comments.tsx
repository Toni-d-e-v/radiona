import { MessageSquare } from 'lucide-react';
import type { CommentItem } from '@radiona/db';
import { CommentForm, ReplyForm } from './CommentForm';
import { deleteCommentAction } from '@/server/comment-actions';
import { Button, Section } from '@/components/ui';
import { ActionForm } from '@/components/ui/ActionForm';

/** Threaded comments (two levels) with an add form. */
export function Comments({
  entityType,
  entityId,
  comments,
  currentUserId,
  canComment,
  canModerate = false,
}: {
  entityType: 'page' | 'task';
  entityId: string;
  comments: CommentItem[];
  currentUserId: string;
  canComment: boolean;
  /** Owners and admins may remove anyone's comment. */
  canModerate?: boolean;
}) {
  const roots = comments.filter((c) => !c.parentCommentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentCommentId === id);

  function Comment({ comment }: { comment: CommentItem }) {
    const initials = (comment.authorName ?? '?')
      .split(' ')
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();

    return (
      <div className="flex gap-2.5">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-label font-semibold tracking-normal text-ink-muted">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-ui font-medium text-ink">{comment.authorName ?? 'Unknown'}</span>
            {comment.authorId === currentUserId || canModerate ? (
              <ActionForm
                action={deleteCommentAction}
                confirm={{
                  title: 'Delete this comment?',
                  body: 'Replies to it are removed too. This cannot be undone.',
                  confirmLabel: 'Delete comment',
                }}
              >
                <input type="hidden" name="commentId" value={comment.id} />
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs text-danger hover:bg-danger/10"
                >
                  Delete
                </Button>
              </ActionForm>
            ) : null}
          </div>
          <p className="whitespace-pre-wrap text-ui leading-relaxed text-ink [overflow-wrap:anywhere]">
            {comment.body}
          </p>
        </div>
      </div>
    );
  }

  return (
    <Section title={`Comments (${comments.length})`}>
      {roots.length === 0 ? (
        <p className="flex items-center gap-2 text-xs text-ink-muted">
          <MessageSquare className="size-3.5" />
          No comments yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {roots.map((comment) => (
            <li key={comment.id} className="rounded-lg border border-line bg-surface p-3">
              <Comment comment={comment} />
              {repliesOf(comment.id).length > 0 ? (
                <ul className="mt-3 flex flex-col gap-3 border-l border-line pl-3">
                  {repliesOf(comment.id).map((reply) => (
                    <li key={reply.id}>
                      <Comment comment={reply} />
                    </li>
                  ))}
                </ul>
              ) : null}
              {canComment ? (
                <ReplyForm
                  entityType={entityType}
                  entityId={entityId}
                  parentCommentId={comment.id}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {canComment ? (
        <div className="mt-2">
          <CommentForm entityType={entityType} entityId={entityId} />
        </div>
      ) : null}
    </Section>
  );
}
