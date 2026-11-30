import Link from 'next/link';
import { Bell } from 'lucide-react';
import type { NotificationRow } from '@radiona/db';
import { markAllReadAction, markReadAction } from '@/server/notification-actions';
import { AppPage, Button, Card, EmptyState, PageHeader, RelativeDate } from '@/components/ui';
import { cn } from '@/lib/cn';
import { ActionForm } from '@/components/ui/ActionForm';

export function NotificationList({ items, title }: { items: NotificationRow[]; title: string }) {
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <AppPage className="max-w-[60rem]">
      <PageHeader
        title={title}
        meta={
          <span className="text-ink-muted">
            {unread > 0 ? `${unread} unread` : 'All caught up'}
          </span>
        }
        actions={
          unread > 0 ? (
            <ActionForm action={markAllReadAction}>
              <Button type="submit" size="sm">
                Mark all as read
              </Button>
            </ActionForm>
          ) : null
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Nothing here yet"
          description="Mentions, replies and assignments show up here."
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li
                key={item.id}
                className={cn(
                  'relative flex items-start justify-between gap-3 px-4 py-3',
                  item.link && 'transition-colors hover:bg-surface-sunken',
                  !item.readAt && 'bg-accent-weak/40',
                )}
              >
                <div className="min-w-0">
                  <p className="text-ui font-medium text-ink">
                    {item.link ? (
                      // The whole row opens it; Mark read sits above the link.
                      <Link
                        href={item.link}
                        className="after:absolute after:inset-0 hover:underline"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                  </p>
                  {item.body ? (
                    <p className="mt-0.5 line-clamp-2 text-meta text-ink-muted">{item.body}</p>
                  ) : null}
                  <RelativeDate date={item.createdAt} className="mt-1 block text-meta" />
                </div>
                {!item.readAt ? (
                  <ActionForm action={markReadAction} className="relative z-10">
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      Mark read
                    </Button>
                  </ActionForm>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AppPage>
  );
}
