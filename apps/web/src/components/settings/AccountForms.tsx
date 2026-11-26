'use client';

import { changePasswordAction, updateProfileAction } from '@/server/account-actions';
import { Button, Checkbox, Field, FormMessage, Input } from '@/components/ui';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

export function ProfileForm({
  name,
  email,
  emailNotifications,
}: {
  name: string;
  email: string;
  emailNotifications: boolean;
}) {
  const [state, form, pending] = useFormAction(updateProfileAction);
  useRefreshOnSuccess(state);
  return (
    <form {...form} className="flex flex-col gap-4">
      <Field label="Name">
        <Input name="name" required defaultValue={name} key={name} autoComplete="name" />
      </Field>
      <Field label="Email" hint="Ask an owner or admin to change the email you sign in with.">
        <Input value={email} readOnly disabled />
      </Field>
      <label className="flex items-start gap-2.5 text-ui text-ink">
        <Checkbox
          name="emailNotifications"
          defaultChecked={emailNotifications}
          className="mt-0.5"
        />
        <span>
          Email me about mentions, replies and assignments
          <span className="block text-meta text-ink-muted">
            They always appear in your inbox here.
          </span>
        </span>
      </label>
      <FormMessage error={state.error} />
      <div>
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save profile'}
        </Button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, form, pending] = useFormAction(changePasswordAction);
  return (
    <form {...form} className="flex flex-col gap-4">
      <Field label="Current password">
        <Input name="current" type="password" required autoComplete="current-password" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" hint="At least 8 characters.">
          <Input name="next" type="password" required autoComplete="new-password" />
        </Field>
        <Field label="Repeat new password">
          <Input name="confirm" type="password" required autoComplete="new-password" />
        </Field>
      </div>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? 'Changing…' : 'Change password'}
        </Button>
        <p className="text-meta text-ink-muted">Signs you out everywhere else.</p>
      </div>
    </form>
  );
}
