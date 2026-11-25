'use client';

import { useState } from 'react';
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

/** The shipped accent (`--accent`), as the hex a color input needs. */
const DEFAULT_ACCENT = '#4f46e5';

function Save({ pending }: { pending: boolean }) {
  return (
    <div>
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? 'Saving…' : 'Save changes'}
      </Button>
    </div>
  );
}

export function OrganizationForm({
  name,
  currency,
  rate,
}: {
  name: string;
  currency: string;
  rate: string;
}) {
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
      <Field
        label="Default hourly rate"
        hint="Used for all logged time, so nobody has to type it. A project can have its own."
      >
        <Input
          name="defaultRate"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          defaultValue={rate}
          key={`rate-${rate}`}
          className="tabular"
        />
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
  const [color, setColor] = useState(primaryColor);
  const [logo, setLogo] = useState(logoUrl);
  useRefreshOnSuccess(state);
  return (
    <form {...form} className="flex flex-col gap-4">
      <Field label="Logo URL" hint="Shown in the client portal.">
        <Input
          name="logoUrl"
          value={logo}
          onChange={(event) => setLogo(event.target.value)}
          placeholder="https://…"
        />
        {/^https?:\/\//.test(logo) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo}
            alt="Logo preview"
            className="mt-1 h-8 w-auto self-start object-contain"
          />
        ) : null}
      </Field>
      <Field label="Accent color" hint="Used in the portal and on public pages.">
        <span className="flex items-center gap-2">
          {/* Picker and text edit the same value; only the text field is submitted. */}
          <input
            type="color"
            aria-label="Pick accent color"
            value={/^#[0-9a-f]{6}$/i.test(color) ? color : DEFAULT_ACCENT}
            onChange={(event) => setColor(event.target.value)}
            className="size-8 shrink-0 cursor-pointer rounded border border-line-strong bg-transparent p-0.5"
          />
          <Input
            name="primaryColor"
            value={color}
            onChange={(event) => setColor(event.target.value)}
            placeholder={DEFAULT_ACCENT}
            className="w-32"
          />
        </span>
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
          <Field label="Host" hint="Leave blank to use the server’s own mail settings.">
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
      <ActionForm
        action={sendTestEmailAction}
        className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5"
      >
        <p className="text-meta text-ink-muted">Save first, then check that mail arrives.</p>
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
