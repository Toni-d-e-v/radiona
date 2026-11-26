import { MessageSquare } from 'lucide-react';
import type { CommentItem } from '@radiona/db';
import { CommentForm, ReplyForm } from './CommentForm';
import { deleteCommentAction } from '@/server/comment-actions';
import { Avatar, Button, Section } from '@/components/ui';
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
    return (
      <div className="flex gap-2.5">
        <Avatar
          name={comment.authorName ?? 'Unknown'}
          src={comment.authorAvatar}
          size="md"
          className="mt-0.5"
        />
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
          {comment.body ? (
            <p className="whitespace-pre-wrap text-ui leading-relaxed text-ink [overflow-wrap:anywhere]">
              {comment.body}
            </p>
          ) : null}
          {comment.images.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {comment.images.map((image) => (
                <li key={image.id}>
                  <a href={`/api/files/${image.id}`} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/files/${image.id}`}
                      alt={image.filename}
                      loading="lazy"
                      className="max-h-40 max-w-full rounded border border-line object-contain hover:border-line-strong sm:max-w-xs"
                    />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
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
