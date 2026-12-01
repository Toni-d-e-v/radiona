import { CheckCircle2 } from 'lucide-react';
import type { SignedInUser } from '@/lib/session';
import { ImageUpload } from '@/components/images/ImageUpload';
import { ThemeChoice } from '@/components/shell/ThemeToggle';
import { Avatar, Card, Section } from '@/components/ui';
import type { ApiTokenListItem } from '@radiona/db';
import { PasswordForm, ProfileForm } from './AccountForms';
import { ApiTokens } from './ApiTokens';

/** Your own account. Shared by the staff app and the client portal. */
export function AccountPage({
  user,
  passwordChanged,
  apiTokens,
}: {
  user: SignedInUser;
  passwordChanged: boolean;
  /** Staff only; the client portal passes nothing and shows no API section. */
  apiTokens?: { tokens: ApiTokenListItem[]; appUrl: string };
}) {
  return (
    <div className="flex max-w-[44rem] flex-col gap-[var(--section-gap)]">
      {passwordChanged ? (
        <p role="status" className="flex items-center gap-2 text-ui text-ok">
          <CheckCircle2 className="size-4" aria-hidden />
          Password changed. Other devices have been signed out.
        </p>
      ) : null}
      <Section title="Profile">
        <Card className="flex flex-col gap-5 p-5">
          <ImageUpload
            purpose="avatar"
            current={user.avatarUrl}
            label="photo"
            round
            fallback={<Avatar name={user.name} size="lg" />}
          />
          <ProfileForm
            name={user.name}
            email={user.email}
            emailNotifications={user.emailNotifications}
          />
        </Card>
      </Section>
      <Section title="Appearance">
        <Card className="p-5">
          <ThemeChoice />
        </Card>
      </Section>
      <Section title="Password">
        <Card className="p-5">
          <PasswordForm />
        </Card>
      </Section>
      {apiTokens ? (
        <Section title="API tokens">
          <Card className="p-5">
            <ApiTokens tokens={apiTokens.tokens} appUrl={apiTokens.appUrl} />
          </Card>
        </Section>
      ) : null}
    </div>
  );
}
