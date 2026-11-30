'use client';

import { loginAction } from '@/server/auth-actions';
import { Button, FormMessage } from '@/components/ui';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

interface Account {
  email: string;
  password: string;
  label: string;
}

function DemoButton({ account, primary }: { account: Account; primary: boolean }) {
  const [state, form, pending] = useFormAction(loginAction);
  useRefreshOnSuccess(state);
  return (
    <form {...form} className="flex flex-col gap-1">
      <input type="hidden" name="email" value={account.email} />
      <input type="hidden" name="password" value={account.password} />
      <Button
        type="submit"
        variant={primary ? 'primary' : 'secondary'}
        disabled={pending}
        className="w-full"
      >
        {pending ? 'Signing in…' : `Explore as ${account.label}`}
      </Button>
      <FormMessage error={state.error} />
    </form>
  );
}

/** The public demo's way in: one click, as the agency or as its client. */
export function DemoSignIn({ agency, client }: { agency: Account; client: Account }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-accent/30 bg-accent-weak/40 p-4">
      <div>
        <p className="text-ui font-semibold text-ink">This is the public demo</p>
        <p className="mt-0.5 text-meta text-ink-muted">
          Look around and change anything. Everything goes back to how it was every night.
        </p>
      </div>
      <DemoButton account={agency} primary />
      <DemoButton account={client} primary={false} />
      <p className="text-meta text-ink-subtle">
        Or sign in below with {agency.email} / {agency.password}
      </p>
    </div>
  );
}
