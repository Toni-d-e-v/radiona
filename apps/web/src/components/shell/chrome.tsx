'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { Crumb } from './Breadcrumbs';

interface ChromeApi {
  crumbs: Crumb[] | null;
  publish: (crumbs: Crumb[] | null) => void;
}

const ChromeContext = createContext<ChromeApi | null>(null);

export function ChromeProvider({ children }: { children: React.ReactNode }) {
  const [crumbs, setCrumbs] = useState<Crumb[] | null>(null);
  const api = useMemo<ChromeApi>(() => ({ crumbs, publish: setCrumbs }), [crumbs]);
  return <ChromeContext.Provider value={api}>{children}</ChromeContext.Provider>;
}

const FLAT_LABELS: Record<string, string> = {
  '/dashboard': 'Home',
  '/dashboard/tasks': 'My work',
  '/dashboard/time': 'Time report',
  '/dashboard/activity': 'Activity',
  '/clients': 'Clients',
  '/invoices': 'Invoices',
  '/notifications': 'Inbox',
  '/search': 'Search',
  '/templates': 'Templates',
  '/settings/account': 'Settings',
  '/settings/invoices': 'Settings',
  '/settings/organization': 'Settings',
  '/settings/branding': 'Settings',
  '/settings/smtp': 'Settings',
  '/settings/members': 'Settings',
};

/**
 * The trail for the current screen.
 *
 * Nested routes publish their own hierarchy (a document knows its project and
 * client); flat top-level routes fall back to a label map, so the topbar is never
 * blank and never has to guess at a hierarchy that doesn't exist.
 */
export function useCrumbs(): Crumb[] {
  const pathname = usePathname();
  const published = useContext(ChromeContext)?.crumbs;
  if (published && published.length > 0) return published;

  const label = FLAT_LABELS[pathname];
  if (label) return [{ label }];
  return [];
}

/**
 * Rendered by a server layout or page to declare its trail. Clears on unmount so
 * a stale hierarchy can never outlive the screen that owned it.
 */
export function SetCrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const api = useContext(ChromeContext);
  const key = JSON.stringify(crumbs);

  useEffect(() => {
    api?.publish(JSON.parse(key) as Crumb[]);
    return () => api?.publish(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}
