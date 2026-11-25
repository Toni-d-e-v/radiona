'use client';

import dynamic from 'next/dynamic';

/**
 * BlockNote can only run in the browser, so the editor is loaded with SSR
 * disabled. This client wrapper is what server components render.
 */
const PageEditor = dynamic(() => import('./PageEditor').then((m) => m.PageEditor), {
  ssr: false,
  loading: () => <p className="p-4 text-xs text-ink-muted">Loading editor…</p>,
});

export function PageEditorLoader(props: { pageId: string; canWrite: boolean; userName: string }) {
  return <PageEditor {...props} />;
}
