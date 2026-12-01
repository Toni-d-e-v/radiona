'use client';

import { useEffect, useState } from 'react';
import type * as PageEditorModule from './PageEditor';

/**
 * BlockNote can only run in the browser, so the editor module is loaded on the
 * client. This wrapper is what server components render.
 *
 * Deliberately not `next/dynamic`: that always suspends, and React 19 keeps a
 * Suspense fallback on screen for at least 300 ms. With the module preloaded that
 * delay was most of the time it took to open a document.
 */
type EditorModule = typeof PageEditorModule;

let loaded: EditorModule | null = null;
let loading: Promise<EditorModule> | null = null;

function loadEditor(): Promise<EditorModule> {
  loading ??= import('./PageEditor').then((module) => {
    loaded = module;
    return module;
  });
  return loading;
}

/**
 * Starts loading the editor while the browser is idle on any project screen, so
 * opening a document doesn't wait for ~170 KB of editor code. Renders nothing.
 */
export function PreloadEditor() {
  useEffect(() => {
    const start = () => void loadEditor();
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(start, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(start, 500);
    return () => clearTimeout(id);
  }, []);
  return null;
}

export function PageEditorLoader(props: {
  pageId: string;
  people: { id: string; name: string }[];
  title: string;
  canWrite: boolean;
  userName: string;
  initialToken: string;
  repos?: { id: string; fullName: string }[];
  embeds?: { projectId: string; invoices: boolean; time: boolean };
}) {
  // Already in memory after a preload or an earlier document: render at once.
  const [module, setModule] = useState<EditorModule | null>(() => loaded);

  useEffect(() => {
    if (module) return;
    let live = true;
    void loadEditor().then((next) => {
      if (live) setModule(next);
    });
    return () => {
      live = false;
    };
  }, [module]);

  if (!module) return <p className="mb-2 text-meta text-ink-subtle">Loading editor…</p>;
  return <module.PageEditor {...props} />;
}
