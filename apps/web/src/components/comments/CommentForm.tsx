'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownRight, ImagePlus, X } from 'lucide-react';
import { createCommentAction } from '@/server/comment-actions';
import { Button, FormMessage } from '@/components/ui';
import { MentionTextarea, type MentionPerson } from './MentionTextarea';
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
  people = [],
  onDone,
}: Target & { people?: MentionPerson[]; onDone?: () => void }) {
  const [state, form, pending] = useFormAction(createCommentAction);
  useRefreshOnSuccess(state);
  const ref = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const done = useRef(onDone);
  const [images, setImages] = useState<File[]>([]);
  // Remounts the text field once a comment is posted, which empties it.
  const [round, setRound] = useState(0);
  const previews = useMemo(() => images.map((file) => URL.createObjectURL(file)), [images]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  useEffect(() => {
    if (!state.ok) return;
    ref.current?.reset();
    setImages([]);
    setRound((n) => n + 1);
    done.current?.();
  }, [state]);

  const add = (files: Iterable<File>) => {
    const picked = [...files].filter((file) => file.type.startsWith('image/'));
    if (picked.length > 0) setImages((current) => [...current, ...picked].slice(0, 6));
  };

  // The chosen images travel with the form, whatever was picked or pasted.
  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    data.delete('images');
    for (const image of images) data.append('images', image);
    form.action(data);
  };

  return (
    <form ref={ref} {...form} onSubmit={onSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="entityType" value={entityType} />
      <input type="hidden" name="entityId" value={entityId} />
      {parentCommentId ? (
        <input type="hidden" name="parentCommentId" value={parentCommentId} />
      ) : null}
      <MentionTextarea
        key={round}
        people={people}
        name="body"
        rows={parentCommentId ? 2 : 3}
        maxLength={10000}
        onPaste={(event) => add(event.clipboardData.files)}
        autoFocus={Boolean(parentCommentId)}
        aria-label={parentCommentId ? 'Reply' : 'Comment'}
        placeholder={parentCommentId ? 'Write a reply…' : 'Write a comment, or paste an image…'}
      />
      {images.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Images to attach">
          {images.map((file, index) => (
            <li key={previews[index]} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previews[index]}
                alt={file.name}
                className="size-16 rounded border border-line object-cover"
              />
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => setImages((current) => current.filter((_, i) => i !== index))}
                className="absolute -right-1.5 -top-1.5 rounded-full border border-line bg-surface-raised p-0.5 text-ink-muted hover:text-ink"
              >
                <X className="size-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={picker}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          add(event.target.files ?? []);
          event.target.value = '';
        }}
      />
      <FormMessage error={state.error} />
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => picker.current?.click()}
          disabled={images.length >= 6}
        >
          <ImagePlus />
          Add image
        </Button>
        {!parentCommentId && people.length > 0 ? (
          <p className="mr-auto text-meta text-ink-subtle">Type @ to mention someone.</p>
        ) : (
          <span className="mr-auto" />
        )}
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

export function ReplyForm(props: Required<Target> & { people?: MentionPerson[] }) {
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
