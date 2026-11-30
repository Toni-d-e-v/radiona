'use client';

import Link from 'next/link';
import { markReadAction } from '@/server/notification-actions';
import { formDataOf } from '@/lib/use-action';

/** Opening a notification counts as reading it. */
export function NotificationLink({
  id,
  href,
  unread,
  children,
}: {
  id: string;
  href: string;
  unread: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      // The whole row opens it; Mark read sits above the link.
      className="after:absolute after:inset-0 hover:underline"
      onClick={() => {
        if (unread) void markReadAction({}, formDataOf({ id }));
      }}
    >
      {children}
    </Link>
  );
}
