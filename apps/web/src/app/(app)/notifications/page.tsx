import { listNotifications } from '@radiona/db';
import { NotificationList } from '@/components/notifications/NotificationList';
import { requireStaff } from '@/lib/guards';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notifications' };

export default async function NotificationsPage() {
  const actor = await requireStaff();
  return <NotificationList title="Inbox" items={await listNotifications(actor.id)} />;
}
