import { listNotifications } from '@radiona/db';
import { NotificationList } from '@/components/notifications/NotificationList';
import { requireClient } from '@/lib/guards';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notifications' };

export default async function PortalNotificationsPage() {
  const actor = await requireClient();
  return <NotificationList title="Notifications" items={await listNotifications(actor.id)} />;
}
