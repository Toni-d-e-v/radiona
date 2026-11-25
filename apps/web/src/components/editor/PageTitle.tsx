'use client';

import { useFormAction } from '@/lib/use-form-action';
import { useRef } from 'react';
import { renamePageAction } from '@/server/page-actions';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

/**
 * The document title is the page's H1 and edits in place — no separate rename
 * form. Saves on blur or Enter.
 */
export function PageTitle({
  pageId,
  title,
  canWrite,
}: {
  pageId: string;
  title: string;
  canWrite: boolean;
}) {
  const [state, form] = useFormAction(renamePageAction);
  // The title input has no error slot; a failed rename must still be visible.
  useRefreshOnSuccess(state, { toastErrors: true });
  const formRef = useRef<HTMLFormElement>(null);

  if (!canWrite) {
    return <h1 className="text-title text-ink [overflow-wrap:anywhere]">{title}</h1>;
  }

  return (
    <form ref={formRef} {...form}>
      <input type="hidden" name="pageId" value={pageId} />
      <input
        // Re-seeds the field when the title changes elsewhere.
        key={title}
        name="title"
        defaultValue={title}
        aria-label="Page title"
        placeholder="Untitled"
        onBlur={(event) => {
          if (event.target.value.trim() !== title) formRef.current?.requestSubmit();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        className="w-full border-0 bg-transparent p-0 text-title text-ink outline-none [overflow-wrap:anywhere] placeholder:text-ink-subtle/50 focus:ring-0"
      />
      {state.error ? <p className="mt-1 text-xs text-danger">{state.error}</p> : null}
    </form>
  );
}
