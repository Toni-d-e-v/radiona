import Link from 'next/link';
import type { ActivityItem } from '@radiona/db';
import { RelativeDate } from '@/components/ui';
import { activityLink, activityText } from '@/lib/status';

/** One activity entry; it opens what it names when that still exists. */
export function ActivityRow({ item }: { item: ActivityItem }) {
  const href = activityLink(item);
  const row = (
    <>
      <span className="font-medium text-ink">{item.actorName ?? 'Someone'}</span>
      <span className="text-ink-muted">{activityText(item.action, item.entityType)}</span>
      <RelativeDate date={item.createdAt} className="ml-auto shrink-0 text-meta" />
    </>
  );
  const layout = 'flex items-baseline gap-2 px-4 py-2.5 text-ui';
  return (
    <li>
      {href ? (
        <Link href={href} className={`${layout} transition-colors hover:bg-surface-sunken`}>
          {row}
        </Link>
      ) : (
        <div className={layout}>{row}</div>
      )}
    </li>
  );
}
