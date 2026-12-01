import { canAccess } from '@radiona/shared';
import { TabStrip, type Tab } from '@/components/shell/TabStrip';
import { requireStaff } from '@/lib/guards';

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireStaff();
  const manage = canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write');
  const secrets = canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'read');
  const tabs: Tab[] = [
    // Yours, and only yours: nothing here changes the workspace.
    { href: '/settings/account', label: 'Account' },
    ...(manage
      ? [
          { href: '/settings/organization', label: 'Organization' },
          { href: '/settings/branding', label: 'Branding' },
          { href: '/settings/invoices', label: 'Invoices' },
          { href: '/settings/members', label: 'Members' },
        ]
      : []),
    ...(secrets
      ? [
          { href: '/settings/smtp', label: 'Email' },
          { href: '/settings/storage', label: 'Storage' },
          { href: '/settings/github', label: 'GitHub' },
        ]
      : []),
  ];
  return (
    <div className="flex flex-col gap-[var(--section-gap)]">
      <div className="flex flex-col gap-3">
        <h1 className="text-h2 text-ink">Settings</h1>
        <TabStrip tabs={tabs} />
      </div>
      {children}
    </div>
  );
}
