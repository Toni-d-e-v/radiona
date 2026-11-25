'use client';

import { useActionState } from 'react';
import {
  acceptInviteAction,
  createInviteAction,
  forgotAction,
  loginAction,
  resetAction,
  signupAction,
  type ActionState,
} from '@/server/auth-actions';
import { Button, Field, FormMessage, Input, Select } from '@/components/ui';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

const initial: ActionState = {};

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <Button type="submit" variant="primary" size="lg" disabled={pending} className="w-full">
      {children}
    </Button>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signupAction, initial);
  useRefreshOnSuccess(state);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Organization name">
        <Input name="orgName" required className="h-10 text-sm" />
      </Field>
      <Field label="Your name">
        <Input name="name" required autoComplete="name" className="h-10 text-sm" />
      </Field>
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" className="h-10 text-sm" />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <Input
          name="password"
          type="password"
          required
          autoComplete="new-password"
          className="h-10 text-sm"
        />
      </Field>
      <FormMessage error={state.error} message={state.message} />
      <Submit pending={pending}>{pending ? 'Creating…' : 'Create workspace'}</Submit>
    </form>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initial);
  useRefreshOnSuccess(state);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" className="h-10 text-sm" />
      </Field>
      <Field label="Password">
        <Input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="h-10 text-sm"
        />
      </Field>
      <FormMessage error={state.error} message={state.message} />
      <Submit pending={pending}>{pending ? 'Signing in…' : 'Sign in'}</Submit>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotAction, initial);
  useRefreshOnSuccess(state);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" className="h-10 text-sm" />
      </Field>
      <FormMessage error={state.error} message={state.message} />
      <Submit pending={pending}>{pending ? 'Sending…' : 'Send reset link'}</Submit>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetAction, initial);
  useRefreshOnSuccess(state);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" hint="At least 8 characters.">
        <Input
          name="password"
          type="password"
          required
          autoComplete="new-password"
          className="h-10 text-sm"
        />
      </Field>
      <FormMessage error={state.error} message={state.message} />
      <Submit pending={pending}>{pending ? 'Saving…' : 'Set new password'}</Submit>
    </form>
  );
}

export function AcceptInviteForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState(acceptInviteAction, initial);
  useRefreshOnSuccess(state);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <p className="text-sm text-ink-muted">
        Joining as <span className="font-medium text-ink">{email}</span>
      </p>
      <Field label="Your name">
        <Input name="name" required autoComplete="name" className="h-10 text-sm" />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <Input
          name="password"
          type="password"
          required
          autoComplete="new-password"
          className="h-10 text-sm"
        />
      </Field>
      <FormMessage error={state.error} message={state.message} />
      <Submit pending={pending}>{pending ? 'Joining…' : 'Accept and join'}</Submit>
    </form>
  );
}

export function InviteUserForm() {
  const [state, action, pending] = useActionState(createInviteAction, initial);
  useRefreshOnSuccess(state);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <Field label="Email" className="min-w-48 flex-1">
        <Input name="email" type="email" required placeholder="name@agency.com" />
      </Field>
      <Field label="Role">
        <Select name="orgRole" defaultValue="member">
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </Select>
      </Field>
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? 'Sending…' : 'Send invite'}
      </Button>
      <div className="w-full">
        <FormMessage error={state.error} message={state.message} />
      </div>
    </form>
  );
}
