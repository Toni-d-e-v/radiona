'use client';

import { CURRENCIES } from '@radiona/shared';
import {
  sendTestEmailAction,
  setUserRoleAction,
  updateBrandingAction,
  updateOrganizationAction,
  updateSmtpAction,
} from '@/server/settings-actions';
import { Button, Field, FormMessage, Input, Select } from '@/components/ui';
import { ActionForm } from '@/components/ui/ActionForm';
import { formDataOf, useAction } from '@/lib/use-action';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

function Save({ pending }: { pending: boolean }) {
  return (
    <div>
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? 'Saving…' : 'Save'}
      </Button>
    </div>
  );
}

export function OrganizationForm({ name, currency }: { name: string; currency: string }) {
  const [state, form, pending] = useFormAction(updateOrganizationAction);
  useRefreshOnSuccess(state);
  return (
    <form {...form} className="flex flex-col gap-4">
      <Field label="Organization name">
        <Input name="name" required defaultValue={name} key={name} />
      </Field>
      <Field label="Default currency" hint="Used for new invoices. Existing ones don’t change.">
        <Select name="defaultCurrency" defaultValue={currency} key={currency}>
          {CURRENCIES.map((code) => (
            <option key={code}>{code}</option>
          ))}
        </Select>
      </Field>
      <FormMessage error={state.error} />
      <Save pending={pending} />
    </form>
  );
}

export function BrandingForm({
  logoUrl,
  primaryColor,
  brandDomain,
}: {
  logoUrl: string;
  primaryColor: string;
  brandDomain: string;
}) {
  const [state, form, pending] = useFormAction(updateBrandingAction);
  useRefreshOnSuccess(state);
  return (
    <form {...form} className="flex flex-col gap-4">
      <Field label="Logo URL" hint="Shown in the client portal.">
        <Input name="logoUrl" defaultValue={logoUrl} key={logoUrl} placeholder="https://…" />
      </Field>
      <Field label="Accent color" hint="Hex, used in the portal and on public pages.">
        <Input
          name="primaryColor"
          defaultValue={primaryColor}
          key={primaryColor}
          placeholder="#4f46e5"
        />
      </Field>
      <Field
        label="Brand domain"
        hint="Point this domain at the app. It serves public pages only, over https."
      >
        <Input
          name="brandDomain"
          defaultValue={brandDomain}
          key={brandDomain}
          placeholder="docs.youragency.com"
        />
      </Field>
      <FormMessage error={state.error} />
      <Save pending={pending} />
    </form>
  );
}

export function SmtpForm({
  host,
  port,
  user,
  from,
  hasPassword,
}: {
  host: string;
  port: number;
  user: string;
  from: string;
  hasPassword: boolean;
}) {
  const [state, form, pending] = useFormAction(updateSmtpAction);
  useRefreshOnSuccess(state);
  return (
    <div className="flex flex-col gap-6">
      <form {...form} className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
          <Field label="Host" hint="Blank uses the server’s SMTP_* environment.">
            <Input name="host" defaultValue={host} key={host} placeholder="smtp.example.com" />
          </Field>
          <Field label="Port">
            <Input name="port" type="number" defaultValue={port} key={port} />
          </Field>
        </div>
        <Field label="Username">
          <Input name="user" defaultValue={user} key={user} autoComplete="off" />
        </Field>
        <Field
          label="Password"
          hint={hasPassword ? 'Leave blank to keep the saved one.' : 'Stored encrypted.'}
        >
          <Input name="password" type="password" autoComplete="new-password" />
        </Field>
        <Field label="From address">
          <Input
            name="from"
            defaultValue={from}
            key={from}
            placeholder="Agency <hello@agency.com>"
          />
        </Field>
        <FormMessage error={state.error} />
        <Save pending={pending} />
      </form>
      <ActionForm action={sendTestEmailAction}>
        <Button type="submit">Send a test email to me</Button>
      </ActionForm>
    </div>
  );
}

export function OrgRoleSelect({
  userId,
  name,
  role,
}: {
  userId: string;
  name: string;
  role: 'admin' | 'member';
}) {
  const { run, pending } = useAction();
  return (
    <Select
      aria-label={`Role of ${name}`}
      value={role}
      disabled={pending}
      className="w-28"
      onChange={(event) => {
        const next = event.target.value;
        void run(() => setUserRoleAction({}, formDataOf({ userId, orgRole: next })));
      }}
    >
      <option value="admin">Admin</option>
      <option value="member">Member</option>
    </Select>
  );
}
