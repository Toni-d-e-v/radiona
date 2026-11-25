'use client';

import { useEffect, useState } from 'react';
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

async function fetchToken(pageId: string): Promise<string> {
  const res = await fetch('/api/collab/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pageId }),
  });
  if (!res.ok) return '';
  const data: unknown = await res.json();
  return data && typeof data === 'object' && 'token' in data && typeof data.token === 'string'
    ? data.token
    : '';
}

type Status = 'connecting' | 'saved' | 'saving' | 'offline' | 'denied';

const STATUS_TEXT: Record<Status, string> = {
  connecting: 'Connecting…',
  saved: 'All changes saved',
  saving: 'Saving…',
  offline: 'Offline — changes aren’t saved yet. Keep this tab open.',
  denied: 'You no longer have edit access, so changes aren’t being saved.',
};

interface Session {
  doc: Y.Doc;
  provider: HocuspocusProvider;
}

/**
 * Owns the collaboration connection.
 *
 * The connection is created *inside* the effect that tears it down. Building it
 * in `useMemo` meant StrictMode's mount → unmount → mount destroyed it and then
 * reused the dead one: the editor accepted typing and silently saved nothing.
 */
export function PageEditor({
  pageId,
  canWrite,
  userName,
}: {
  pageId: string;
  canWrite: boolean;
  userName: string;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [synced, setSynced] = useState(false);
  const [status, setStatus] = useState<Status>('connecting');

  useEffect(() => {
    const doc = new Y.Doc();
    let live = true;
    const update = (next: Status) => {
      if (live) setStatus(next);
    };
    const provider = new HocuspocusProvider({
      url: process.env.NEXT_PUBLIC_COLLAB_URL ?? 'ws://localhost:1234',
      name: pageRoom(pageId),
      document: doc,
      // A freshly minted, access-checked token for each (re)connect.
      token: () => fetchToken(pageId),
      onSynced: () => {
        if (!live) return;
        setSynced(true);
        setStatus('saved');
      },
      onUnsyncedChanges: ({ number }) => {
        if (provider.isSynced) update(number > 0 ? 'saving' : 'saved');
      },
      onDisconnect: () => update('offline'),
      onAuthenticationFailed: () => update('denied'),
    });
    setSession({ doc, provider });
    return () => {
      live = false;
      provider.destroy();
      doc.destroy();
      setSession(null);
      setSynced(false);
      setStatus('connecting');
    };
  }, [pageId]);

  const unsaved = status === 'offline' || status === 'denied' || status === 'saving';
  useEffect(() => {
    if (!unsaved || !synced) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved, synced]);

  return (
    <div>
      <p
        role="status"
        data-editor-status={status}
        className={
          status === 'offline' || status === 'denied'
            ? 'mb-2 text-meta text-danger'
            : 'mb-2 text-meta text-ink-subtle'
        }
      >
        {STATUS_TEXT[status]}
      </p>
      {session && synced ? (
        <ConnectedEditor
          session={session}
          editable={canWrite && status !== 'denied'}
          userName={userName}
        />
      ) : null}
    </div>
  );
}

/** Mounted only after the first sync, so nobody types into a document that hasn't loaded. */
function ConnectedEditor({
  session,
  editable,
  userName,
}: {
  session: Session;
  editable: boolean;
  userName: string;
}) {
  const editor = useCreateBlockNote(
    {
      extensions: [
        CollaborationExtension({
          fragment: session.doc.getXmlFragment(COLLAB_FRAGMENT),
          user: { name: userName, color: colorFromString(userName) },
          provider: { awareness: session.provider.awareness ?? undefined },
        }),
      ],
    },
    [session],
  );

  return <BlockNoteView editor={editor} editable={editable} className="radiona-editor" />;
}
