'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertTriangle, ExternalLink, GitBranch, RefreshCw } from 'lucide-react';
import {
  linkRepoAction,
  syncRepoNowAction,
  unlinkRepoAction,
  updateRepoAction,
} from '@/server/repo-actions';
import {
  ActionForm,
  Button,
  Card,
  Checkbox,
  Field,
  FormMessage,
  Input,
  Mono,
  RelativeDate,
} from '@/components/ui';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

export interface RepoView {
  id: string;
  fullName: string;
  defaultBranch: string;
  docsPath: string;
  docsSync: boolean;
  docsRootPageId: string | null;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  hasWebhook: boolean;
}

export function LinkRepoForm({ projectId }: { projectId: string }) {
  const [state, form, pending] = useFormAction(linkRepoAction);
  useRefreshOnSuccess(state);
  return (
    <Card className="p-5">
      <form {...form} className="flex flex-col gap-4">
        <input type="hidden" name="projectId" value={projectId} />
        <p className="text-h3 text-ink">Link a repository</p>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field label="Repository" hint="owner/name or its GitHub link.">
            <Input name="repo" required placeholder="acme/website" autoComplete="off" />
          </Field>
          <Field label="Docs folder" hint="Empty for the whole repository.">
            <Input name="docsPath" defaultValue="docs" />
          </Field>
        </div>
        <label className="flex items-start gap-2.5 text-ui text-ink">
          <Checkbox name="docsSync" defaultChecked className="mt-0.5" />
          <span>
            Mirror the docs folder into pages
            <span className="block text-meta text-ink-muted">
              Markdown files become internal pages, replaced on every push to the default branch.
            </span>
          </span>
        </label>
        <FormMessage error={state.error} />
        <div>
          <Button type="submit" variant="primary" disabled={pending}>
            <GitBranch />
            {pending ? 'Linking…' : 'Link repository'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function RepoSettings({ repo }: { repo: RepoView }) {
  const [state, form, pending] = useFormAction(updateRepoAction);
  useRefreshOnSuccess(state);
  return (
    <form {...form} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="repoId" value={repo.id} />
      <Field label="Docs folder" className="min-w-[12rem] flex-1">
        <Input name="docsPath" defaultValue={repo.docsPath} />
      </Field>
      <label className="flex items-center gap-2 pb-2 text-ui text-ink">
        <Checkbox name="docsSync" defaultChecked={repo.docsSync} />
        Sync docs
      </label>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? 'Saving…' : 'Save'}
      </Button>
      <FormMessage error={state.error} />
    </form>
  );
}

export function RepoCard({
  repo,
  projectId,
  canChange,
  manualWebhook,
}: {
  repo: RepoView;
  projectId: string;
  canChange: boolean;
  manualWebhook: { url: string; secret: string } | null;
}) {
  const [showSecret, setShowSecret] = useState(false);
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <GitBranch className="size-4 text-ink-subtle" aria-hidden />
        <a
          href={`https://github.com/${repo.fullName}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-h3 text-ink hover:underline"
        >
          {repo.fullName}
          <ExternalLink className="size-3.5 text-ink-subtle" aria-hidden />
        </a>
        <span className="text-meta text-ink-muted">
          <Mono>{repo.defaultBranch}</Mono>
        </span>
        <div className="ml-auto flex items-center gap-2">
          {canChange && repo.docsSync ? (
            <ActionForm action={syncRepoNowAction}>
              <input type="hidden" name="repoId" value={repo.id} />
              <Button type="submit" size="sm">
                <RefreshCw />
                Sync now
              </Button>
            </ActionForm>
          ) : null}
          {canChange ? (
            <ActionForm
              action={unlinkRepoAction}
              confirm={{
                title: `Unlink ${repo.fullName}?`,
                body: 'Synced pages stay but stop following the repository. Code already in documents stays too.',
                confirmLabel: 'Unlink',
                tone: 'danger',
              }}
            >
              <input type="hidden" name="repoId" value={repo.id} />
              <Button type="submit" size="sm" variant="ghost">
                Unlink
              </Button>
            </ActionForm>
          ) : null}
        </div>
      </div>

      {repo.docsSync ? (
        <div className="flex flex-col gap-1 text-ui text-ink-muted">
          <p>
            Docs from <Mono>{repo.docsPath || '/'}</Mono>
            {repo.lastSyncedAt ? (
              <>
                , last synced <RelativeDate date={repo.lastSyncedAt} />
              </>
            ) : (
              ', not synced yet'
            )}
            {repo.docsRootPageId ? (
              <>
                {' · '}
                <Link
                  href={`/projects/${projectId}/pages/${repo.docsRootPageId}`}
                  className="text-accent-ink underline"
                >
                  Open
                </Link>
              </>
            ) : null}
          </p>
          {repo.lastSyncError ? (
            <p role="alert" className="flex items-center gap-2 text-danger">
              <AlertTriangle className="size-4 shrink-0" aria-hidden />
              {repo.lastSyncError}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-ui text-ink-muted">
          Docs sync is off. Code can still be picked into documents.
        </p>
      )}

      {canChange ? <RepoSettings repo={repo} /> : null}

      {manualWebhook && repo.docsSync ? (
        <details className="rounded-md border border-line p-3 text-ui">
          <summary className="cursor-pointer text-ink">Set up the push webhook by hand</summary>
          <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-ink-muted">
            <li>In {repo.fullName} on GitHub, open Settings → Webhooks → Add webhook.</li>
            <li>
              Payload URL: <Mono>{manualWebhook.url}</Mono>
            </li>
            <li>Content type: application/json. Events: just the push event.</li>
            <li>
              Secret:{' '}
              {showSecret ? (
                <Mono>{manualWebhook.secret}</Mono>
              ) : (
                <Button type="button" size="sm" variant="ghost" onClick={() => setShowSecret(true)}>
                  Show secret
                </Button>
              )}
            </li>
          </ol>
        </details>
      ) : null}
    </Card>
  );
}
