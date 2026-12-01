'use client';

import { useState } from 'react';
import * as Ariakit from '@ariakit/react';
import { GitBranch, GitCommitHorizontal, X } from 'lucide-react';
import { commitPageAction } from '@/server/repo-actions';
import { useDocumentIO } from '@/components/editor/document-io';
import { Button, Checkbox, Field, FormMessage, Input, useToast } from '@/components/ui';

/**
 * On a page mirrored from a repository: where it comes from, and, for people
 * who may change the project's repositories, a way to commit the edits back to
 * that file instead of losing them on the next push.
 */
export function SyncedBanner({
  pageId,
  owner,
  repo,
  path,
  canCommit,
}: {
  pageId: string;
  owner: string;
  repo: string;
  path: string;
  canCommit: boolean;
}) {
  const io = useDocumentIO(pageId);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(`Update ${path} from radiona`);
  const [overwrite, setOverwrite] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const fileUrl = `https://github.com/${owner}/${repo}/blob/HEAD/${path
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;

  async function commit() {
    if (!io) return;
    setPending(true);
    setError(undefined);
    try {
      const markdown = await io.toMarkdown();
      const result = await commitPageAction({ pageId, markdown, message, overwrite });
      if (result.ok) {
        setOpen(false);
        setOverwrite(false);
        setConflict(false);
        toast.ok(result.message ?? 'Committed.');
      } else {
        setError(result.error);
        setConflict(Boolean(result.conflict));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-line bg-surface-raised px-3 py-2 text-meta text-ink-muted">
      <GitBranch className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
      <span className="min-w-0 flex-1">
        Synced from{' '}
        <a
          className="text-accent-ink underline"
          href={fileUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {owner}/{repo} · <span className="font-mono">{path}</span>
        </a>
        .{' '}
        {canCommit
          ? 'A push to the repository replaces this page, so commit your edits to keep them.'
          : 'A push to the repository replaces this page; change the file there instead.'}
      </span>
      {canCommit ? (
        <Button type="button" size="sm" onClick={() => setOpen(true)} disabled={!io}>
          <GitCommitHorizontal />
          Commit to GitHub
        </Button>
      ) : null}

      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        backdrop={<div className="fixed inset-0 z-40 animate-fade-in bg-scrim/60" />}
        className="fixed left-1/2 top-1/2 z-50 flex w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col animate-pop-in rounded-lg border border-line bg-surface-raised shadow-pop"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <Ariakit.DialogHeading className="font-display text-h3 font-semibold text-ink">
              Commit to GitHub
            </Ariakit.DialogHeading>
            <p className="mt-0.5 text-xs text-ink-muted">
              Saves this page as <span className="font-mono">{path}</span> in {owner}/{repo}, on the
              default branch. The title becomes the file’s first heading.
            </p>
          </div>
          <Ariakit.DialogDismiss
            className="rounded p-1 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
            aria-label="Close"
          >
            <X className="size-4" />
          </Ariakit.DialogDismiss>
        </div>
        <div className="flex flex-col gap-4 p-4">
          <Field label="Commit message">
            <Input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={300}
            />
          </Field>
          {conflict ? (
            <label className="flex items-start gap-2.5 text-ui text-ink">
              <Checkbox
                checked={overwrite}
                onChange={(event) => setOverwrite(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                Overwrite the newer version on GitHub
                <span className="block text-meta text-ink-muted">
                  Someone pushed to this file after the last sync. Their change is replaced by this
                  page.
                </span>
              </span>
            </label>
          ) : null}
          <FormMessage error={error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => void commit()}
              disabled={pending || !message.trim() || (conflict && !overwrite)}
            >
              {pending ? 'Committing…' : 'Commit'}
            </Button>
          </div>
        </div>
      </Ariakit.Dialog>
    </div>
  );
}
