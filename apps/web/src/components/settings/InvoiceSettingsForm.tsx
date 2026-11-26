'use client';

import { useState } from 'react';
import { computeTotals } from '@radiona/shared';
import { updateInvoiceSettingsAction } from '@/server/settings-actions';
import { InvoiceDocument } from '@/components/invoices/InvoiceDocument';
import { Button, Field, FormMessage, Input, Textarea } from '@/components/ui';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

interface Settings {
  details: string;
  footer: string;
  taxPercent: string;
  dueDays: string;
}

const day = (offset: number): string =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

/** Settings on the left, the invoice they produce on the right, updating as you type. */
export function InvoiceSettingsForm({
  initial,
  org,
  currency,
}: {
  initial: Settings;
  org: { name: string; logoUrl: string | null };
  currency: string;
}) {
  const [state, form, pending] = useFormAction(updateInvoiceSettingsAction);
  useRefreshOnSuccess(state);
  const [values, setValues] = useState(initial);
  const set = (patch: Partial<Settings>) => setValues((current) => ({ ...current, ...patch }));

  const lines = [
    { id: 'a', description: 'Design, sprint 1', quantity: '12', unitAmountCents: 6000 },
    { id: 'b', description: 'Hosting, November', quantity: '1', unitAmountCents: 2500 },
  ].map((line) => ({ ...line, amountCents: Number(line.quantity) * line.unitAmountCents }));
  const totals = computeTotals(
    lines.map((line) => line.amountCents),
    Number(values.taxPercent) || 0,
  );
  const dueDays = Number.parseInt(values.dueDays, 10);

  return (
    <div className="grid grid-cols-1 gap-[var(--section-gap)] xl:grid-cols-[22rem_minmax(0,1fr)]">
      <form {...form} className="flex flex-col gap-4">
        <Field label="Your details" hint="Address, VAT number / OIB, IBAN… one per line.">
          <Textarea
            name="details"
            rows={5}
            value={values.details}
            onChange={(event) => set({ details: event.target.value })}
            placeholder={'Ilica 1, 10000 Zagreb\nOIB 12345678901\nIBAN HR12 3456 7890 1234 5678 9'}
          />
        </Field>
        <Field label="Footer" hint="Payment instructions or a thank-you, printed at the bottom.">
          <Textarea
            name="footer"
            rows={3}
            value={values.footer}
            onChange={(event) => set({ footer: event.target.value })}
            placeholder="Please pay within the due date, quoting the invoice number."
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Default tax %">
            <Input
              name="taxPercent"
              inputMode="decimal"
              value={values.taxPercent}
              onChange={(event) => set({ taxPercent: event.target.value })}
              className="tabular"
            />
          </Field>
          <Field label="Payment term" hint="Days until due">
            <Input
              name="dueDays"
              inputMode="numeric"
              value={values.dueDays}
              onChange={(event) => set({ dueDays: event.target.value })}
              className="tabular"
            />
          </Field>
        </div>
        <p className="text-meta text-ink-subtle">
          Defaults apply to new invoices; you can still change them on each one. The logo and name
          come from Branding and Organization.
        </p>
        <FormMessage error={state.error} />
        <div>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? 'Saving…' : 'Save invoice settings'}
          </Button>
        </div>
      </form>

      <div className="min-w-0">
        <p className="mb-2 text-meta text-ink-muted">Preview</p>
        <InvoiceDocument
          invoice={{
            number: 'INV-0042',
            issueDate: day(0),
            dueDate: day(Number.isFinite(dueDays) ? dueDays : 14),
            currency,
            ...totals,
            notes: null,
            from: {
              name: org.name,
              logoUrl: org.logoUrl,
              details: values.details || null,
              footer: values.footer || null,
            },
            to: { name: 'Acme Inc', address: 'Main Street 1\nSpringfield', taxId: 'HR98765432109' },
            items: lines,
          }}
        />
      </div>
    </div>
  );
}
