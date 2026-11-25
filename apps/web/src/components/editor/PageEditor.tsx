'use client';

import { useEffect, useMemo } from 'react';
import * as Y from 'yjs';
import { HocuspocusProvider } from '@hocuspocus/provider';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/ariakit';
import { CollaborationExtension } from '@blocknote/core/yjs';
import { COLLAB_FRAGMENT, pageRoom } from '@radiona/shared';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/ariakit/style.css';

/** Deterministic-ish presence color from a display name. */
function colorFromString(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = value.charCodeAt(i) + ((hash << 5) - hash);
  return `hsl(${Math.abs(hash) % 360} 70% 45%)`;
}

export function PageEditor({
  pageId,
  canWrite,
  userName,
}: {
  pageId: string;
  canWrite: boolean;
  userName: string;
}) {
  // A fresh Y.Doc per page — pageId is the intentional reset key.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const doc = useMemo(() => new Y.Doc(), [pageId]);

  const provider = useMemo(
    () =>
      new HocuspocusProvider({
        url: process.env.NEXT_PUBLIC_COLLAB_URL ?? 'ws://localhost:1234',
        name: pageRoom(pageId),
        document: doc,
        // Fetch a freshly-minted, access-checked token for each (re)connect.
        token: async () => {
          const res = await fetch('/api/collab/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pageId }),
          });
          if (!res.ok) return '';
          const data: unknown = await res.json();
          return data &&
            typeof data === 'object' &&
            'token' in data &&
            typeof data.token === 'string'
            ? data.token
            : '';
        },
      }),
    [pageId, doc],
  );

  useEffect(() => {
    return () => {
      provider.destroy();
      doc.destroy();
    };
  }, [provider, doc]);

  const editor = useCreateBlockNote(
    {
      extensions: [
        CollaborationExtension({
          fragment: doc.getXmlFragment(COLLAB_FRAGMENT),
          user: { name: userName, color: colorFromString(userName) },
          provider: { awareness: provider.awareness ?? undefined },
        }),
      ],
    },
    [provider],
  );

  return <BlockNoteView editor={editor} editable={canWrite} className="radiona-editor" />;
}
