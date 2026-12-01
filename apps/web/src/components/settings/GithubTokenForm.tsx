'use client';

import { CheckCircle2 } from 'lucide-react';
import { removeGithubTokenAction, saveGithubTokenAction } from '@/server/repo-actions';
import { ActionForm, Button, Field, FormMessage, Input } from '@/components/ui';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

export function GithubTokenForm({
  connected,
  login,
}: {
  connected: boolean;
  login: string | null;
}) {
  const [state, form, pending] = useFormAction(saveGithubTokenAction);
  useRefreshOnSuccess(state);
  return (
    <div className="flex flex-col gap-5">
      {connected ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-ui text-ink">
            <CheckCircle2 className="size-4 text-ok" aria-hidden />
            Connected{login ? ` as ${login}` : ''}.
          </p>
          <ActionForm
            action={removeGithubTokenAction}
            confirm={{
              title: 'Disconnect GitHub?',
              body: 'Code pickers and docs sync stop working until a new token is added. Pages already synced stay.',
              confirmLabel: 'Disconnect',
              tone: 'danger',
            }}
          >
            <Button type="submit" variant="ghost" size="sm">
              Disconnect
            </Button>
          </ActionForm>
        </div>
      ) : null}
      <form {...form} className="flex flex-col gap-4">
        <Field
          label={connected ? 'Replace token' : 'GitHub token'}
          hint="Stored encrypted. Only the owner can see this page."
        >
          <Input
            name="token"
            type="password"
            required
            autoComplete="off"
            placeholder="github_pat_…"
          />
        </Field>
        <FormMessage error={state.error} />
        <div>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? 'Checking…' : connected ? 'Replace token' : 'Connect GitHub'}
          </Button>
        </div>
      </form>
    </div>
  );
}
