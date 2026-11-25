'use client';

import { useFormAction } from '@/lib/use-form-action';
import { CalendarClock, Globe, Link2, Lock } from 'lucide-react';
import { publishPageAction, unpublishPageAction } from '@/server/publish-actions';
import { Badge, Button, Checkbox, Field, FormMessage, Input } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { ActionForm } from '@/components/ui/ActionForm';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

interface ShareProps {
  pageId: string;
  published: boolean;
  publicUrl: string | null;
  hasPassword: boolean;
  expiresAt: string | null;
}

function ShareForm({ pageId, published, publicUrl, hasPassword, expiresAt }: ShareProps) {
  const [state, form, pending] = useFormAction(publishPageAction);
  useRefreshOnSuccess(state);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-muted">
        Publishing sets this document to <span className="font-medium text-ink">public</span> and
        gives it a link anyone can open — no sign-in required.
      </p>

      {published && publicUrl ? (
        <div className="flex flex-col gap-2 rounded border border-line bg-surface-sunken p-3">
          <span className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
            <Link2 className="size-3.5" />
            Public link
          </span>
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="break-all font-mono text-xs text-accent-ink hover:underline"
          >
            {publicUrl}
          </a>
          <div className="flex flex-wrap gap-2">
            {hasPassword ? (
              <Badge tone="info">
                <Lock className="size-3" />
                Password required
              </Badge>
            ) : null}
            {expiresAt ? (
              <Badge tone="neutral">
                <CalendarClock className="size-3" />
                Expires {expiresAt}
              </Badge>
            ) : null}
          </div>
        </div>
      ) : null}

      <form {...form} className="flex flex-col gap-3">
        <input type="hidden" name="pageId" value={pageId} />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label={hasPassword ? 'New password' : 'Password'}
            hint={hasPassword ? 'Leave blank to keep the current one' : 'Optional'}
          >
            <Input
              name="password"
              type="text"
              autoComplete="off"
              placeholder={hasPassword ? 'Unchanged' : 'No password'}
            />
          </Field>
          <Field label="Expires" hint="Blank means never">
            <Input name="expiresAt" type="date" defaultValue={expiresAt ?? ''} />
          </Field>
        </div>
        {hasPassword ? (
          <label className="flex items-center gap-2 text-sm text-ink-muted">
            <Checkbox name="removePassword" />
            Remove the password
          </label>
        ) : null}
        <FormMessage error={state.error} message={state.message} />
        <div className="flex justify-end">
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? 'Publishing…' : published ? 'Update link' : 'Publish document'}
          </Button>
        </div>
      </form>

      {published ? (
        <ActionForm
          action={unpublishPageAction}
          confirm={{
            title: 'Unpublish this document?',
            body: 'The public link stops working immediately. Anyone holding it will see a not-found page.',
            confirmLabel: 'Unpublish',
          }}
          className="border-t border-line pt-3"
        >
          <input type="hidden" name="pageId" value={pageId} />
          <Button type="submit" variant="danger" size="sm">
            Unpublish — revert to draft
          </Button>
        </ActionForm>
      ) : null}
    </div>
  );
}

/** Share lives behind one button in the document header. */
export function ShareButton(props: ShareProps) {
  return (
    <FormDialog
      label={props.published ? 'Shared' : 'Share'}
      icon={<Globe />}
      variant={props.published ? 'secondary' : 'ghost'}
      size="sm"
      title="Share this document"
    >
      {() => <ShareForm {...props} />}
    </FormDialog>
  );
}
