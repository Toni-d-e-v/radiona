import { canAccess } from '@radiona/shared';
import { TabStrip } from '@/components/shell/TabStrip';
import { requireStaff } from '@/lib/guards';

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireStaff();
  const secrets = canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'read');
  return (
    <div className="flex flex-col gap-[var(--section-gap)]">
      <TabStrip
        tabs={[
          { href: '/settings/organization', label: 'Organization' },
          { href: '/settings/branding', label: 'Branding' },
          { href: '/settings/members', label: 'Members' },
          ...(secrets ? [{ href: '/settings/smtp', label: 'Email' }] : []),
          { href: '/settings/templates', label: 'Templates' },
        ]}
      />
      {children}
    </div>
  );
}
