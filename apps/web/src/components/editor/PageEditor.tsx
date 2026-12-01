'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as Y from 'yjs';
import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  useCreateBlockNote,
  type DefaultReactSuggestionItem,
} from '@blocknote/react';
import { filterSuggestionItems } from '@blocknote/core/extensions';
import { BlockNoteView } from '@blocknote/ariakit';
import { editorSchema, repoRefUrl, type RepoRefKind } from '@radiona/shared/editor';
import { CollaborationExtension } from '@blocknote/core/yjs';
import { COLLAB_FRAGMENT, pageRoom } from '@radiona/shared';
import { notifyDocumentMentionAction, renamePageAction } from '@/server/page-actions';
import { formDataOf } from '@/lib/use-action';
import { literalMarkdown, prepareImport } from '@/lib/import-text';
import { listRepoFilesAction } from '@/server/code-actions';
import { codeBlock } from './code-highlight';
import { codeRefBlock } from './code-ref-block';
import { invoiceEmbedBlock, timeReportBlock } from './embed-blocks';
import { InvoicePicker } from './InvoicePicker';
import { CodeRefPicker, type CodeRefProps } from './CodeRefPicker';
import { RepoContext } from './repo-context';
import { publishDocumentIO } from './document-io';
import {
  cleanNotionCode,
  hasFencedCode,
  looksLikeMarkdown,
  normalizeLineEndings,
} from './markdown-paste';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/ariakit/style.css';

// The shared document schema, plus what only the browser needs: highlighted code
// and the interactive view of repository excerpts (same type and props).
const schema = editorSchema.extend({
  blockSpecs: {
    codeBlock,
    codeRef: codeRefBlock(),
    invoiceEmbed: invoiceEmbedBlock(),
    timeReport: timeReportBlock(),
  },
});

type Repo = { id: string; fullName: string };

/** What the author may place in the document beyond text. */
export interface EmbedPermissions {
  projectId: string;
  /** Owner/admin: invoices. */
  invoices: boolean;
  /** Sees everyone's time on the project. */
  time: boolean;
}

const NO_EMBEDS: EmbedPermissions = { projectId: '', invoices: false, time: false };

function monthRange(): { from: string; to: string } {
  const now = new Date();
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
  return { from: first.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) };
}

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
  title,
  canWrite,
  userName,
  initialToken,
  people,
  repos = [],
  embeds = NO_EMBEDS,
}: {
  /** Invoices and time reports the author may place. */
  embeds?: EmbedPermissions;
  /** Who can be @mentioned: people who can read this document. */
  people: { id: string; name: string }[];
  /** Repositories linked to the project, for code excerpts and `#` tags. */
  repos?: Repo[];
  pageId: string;
  /** For export file names, and replaced on import while still "Untitled". */
  title: string;
  canWrite: boolean;
  userName: string;
  /** Signed by the server with the page; used once, then refreshed per reconnect. */
  initialToken: string;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [synced, setSynced] = useState(false);
  const [status, setStatus] = useState<Status>('connecting');

  useEffect(() => {
    const doc = new Y.Doc();
    let live = true;
    let unused = initialToken;
    const update = (next: Status) => {
      if (live) setStatus(next);
    };
    const provider = new HocuspocusProvider({
      url: process.env.NEXT_PUBLIC_COLLAB_URL ?? 'ws://localhost:1234',
      name: pageRoom(pageId),
      document: doc,
      // The page's own token first; a freshly minted, access-checked one for each
      // reconnect after that.
      token: async () => {
        const token = unused;
        unused = '';
        return token || fetchToken(pageId);
      },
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
    // A new token alone must not reconnect: it changes on every server render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          pageId={pageId}
          session={session}
          editable={canWrite && status !== 'denied'}
          userName={userName}
          title={title}
          people={people}
          repos={repos}
          embeds={embeds}
        />
      ) : null}
    </div>
  );
}

/** The theme the app is showing: an explicit choice, else the system's. */
function useAppTheme(): 'light' | 'dark' {
  const read = (): 'light' | 'dark' => {
    const chosen = document.documentElement.getAttribute('data-theme');
    if (chosen === 'light' || chosen === 'dark') return chosen;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  };
  const [theme, setTheme] = useState(read);
  useEffect(() => {
    const update = () => setTheme(read());
    const media = window.matchMedia('(prefers-color-scheme: light)');
    media.addEventListener('change', update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    return () => {
      media.removeEventListener('change', update);
      observer.disconnect();
    };
  }, []);
  return theme;
}

/** Mounted only after the first sync, so nobody types into a document that hasn't loaded. */
/** Stores an image dropped or pasted into the document; returns the URL to embed. */
async function uploadImage(pageId: string, file: File): Promise<string> {
  const body = new FormData();
  body.set('pageId', pageId);
  body.set('file', file);
  const res = await fetch('/api/files', { method: 'POST', body });
  const data: unknown = await res.json().catch(() => null);
  if (res.ok && data && typeof data === 'object' && 'url' in data && typeof data.url === 'string') {
    return data.url;
  }
  const reason =
    data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
      ? data.error
      : 'The image didn’t upload. Try again.';
  // BlockNote shows a failed upload in the block itself.
  throw new Error(reason);
}

function ConnectedEditor({
  pageId,
  session,
  editable,
  userName,
  title,
  people,
  repos,
  embeds,
}: {
  people: { id: string; name: string }[];
  repos: Repo[];
  embeds: EmbedPermissions;
  pageId: string;
  session: Session;
  editable: boolean;
  userName: string;
  title: string;
}) {
  const router = useRouter();
  const editor = useCreateBlockNote(
    {
      schema,
      uploadFile: (file: File) => uploadImage(pageId, file),
      pasteHandler: ({ event, editor: target, defaultPasteHandler }) => {
        const data = event.clipboardData;
        // BlockNote's own content, files, VS Code, and anything pasted inside a
        // code block keep the default handling.
        const text = normalizeLineEndings(data?.getData('text/plain') ?? '');
        // Blocks copied from this editor paste as themselves, unless they are
        // Markdown that was once pasted as plain lines: literal ``` fences in
        // paragraphs. Those get a second chance to become real code blocks.
        const ownHtml = data?.types.includes('blocknote/html')
          ? data.getData('blocknote/html')
          : null;
        const literalFences =
          ownHtml !== null &&
          !ownHtml.includes('data-content-type="codeBlock"') &&
          hasFencedCode(text);
        const special =
          (ownHtml !== null && !literalFences) ||
          ['Files', 'vscode-editor-data'].some((type) => data?.types.includes(type));
        const inCode = target.transact((tr) => Boolean(tr.selection.$from.parent.type.spec.code));
        if (special || inCode || !looksLikeMarkdown(text)) return defaultPasteHandler();
        target.pasteMarkdown(cleanNotionCode(text));
        return true;
      },
      extensions: [
        CollaborationExtension({
          fragment: session.doc.getXmlFragment(COLLAB_FRAGMENT),
          user: { name: userName, color: colorFromString(userName) },
          provider: { awareness: session.provider.awareness ?? undefined },
        }),
      ],
    },
    [session, pageId],
  );

  useEffect(() => {
    const inline = (content: unknown): string =>
      Array.isArray(content)
        ? content
            .map((node: unknown) =>
              node && typeof node === 'object' && 'text' in node && typeof node.text === 'string'
                ? node.text
                : '',
            )
            .join('')
        : '';

    publishDocumentIO(pageId, {
      toMarkdown: () => editor.blocksToMarkdownLossy(editor.document),
      toHtml: () => Promise.resolve(editor.blocksToHTMLLossy(editor.document)),
      importFile: async (file) => {
        const prepared = prepareImport(file.name, await file.text());
        let blocks = await editor.tryParseMarkdownToBlocks(
          prepared.kind === 'markdown' ? prepared.body : literalMarkdown(prepared.body),
        );
        const untitled = !title.trim() || title === 'Untitled';
        let newTitle = untitled ? prepared.title : null;
        // A file that opens with its own title names an untitled document.
        const first = blocks[0];
        if (untitled && first?.type === 'heading' && first.props.level === 1) {
          const heading = inline(first.content).trim();
          if (heading && first.children.length === 0) {
            newTitle = heading.slice(0, 200);
            blocks = blocks.slice(1);
          }
        }
        if (blocks.length === 0 && !newTitle) throw new Error('That file is empty.');

        const doc = editor.document;
        const only = doc[0];
        const empty =
          doc.length === 1 &&
          only?.type === 'paragraph' &&
          inline(only.content) === '' &&
          only.children.length === 0;
        if (blocks.length > 0) {
          if (empty) editor.replaceBlocks(doc, blocks);
          else {
            const last = doc[doc.length - 1];
            if (last) editor.insertBlocks(blocks, last, 'after');
          }
        }
        if (newTitle) {
          const result = await renamePageAction({}, formDataOf({ pageId, title: newTitle }));
          if (result.ok) router.refresh();
        }
        return empty ? `Imported ${file.name}.` : `Added ${file.name} at the end.`;
      },
    });
    return () => publishDocumentIO(pageId, null);
  }, [editor, pageId, router, title]);

  const theme = useAppTheme();
  const [picking, setPicking] = useState(false);
  const [pickingInvoice, setPickingInvoice] = useState(false);
  const files = useRef(new Map<string, Promise<string[]>>());
  const filesOf = (repo: Repo): Promise<string[]> => {
    let pending = files.current.get(repo.id);
    if (!pending) {
      pending = listRepoFilesAction(pageId, repo.id).then((r) => (r.ok ? r.data.paths : []));
      files.current.set(repo.id, pending);
    }
    return pending;
  };

  type NewBlock = Parameters<typeof editor.insertBlocks>[0][number];
  /** Into the empty line the menu was opened from, or after the current block. */
  const place = (block: NewBlock) => {
    const current = editor.getTextCursorPosition().block;
    const blank =
      current.type === 'paragraph' &&
      Array.isArray(current.content) &&
      current.content.length === 0;
    if (blank) editor.replaceBlocks([current], [block]);
    else editor.insertBlocks([block], current, 'after');
  };
  const insertCode = (props: CodeRefProps) => {
    place({ type: 'codeRef', props });
    setPicking(false);
  };

  const slashItems = (query: string): DefaultReactSuggestionItem[] => {
    const extra: DefaultReactSuggestionItem[] = [];
    if (repos.length > 0) {
      extra.push({
        title: 'Code from a repository',
        subtext: 'Lines from a linked GitHub repository, pinned to a commit',
        aliases: ['github', 'code', 'snippet', 'excerpt', 'repo'],
        group: 'Workspace',
        onItemClick: () => setPicking(true),
      });
    }
    if (embeds.invoices) {
      extra.push({
        title: 'Invoice',
        subtext: 'One of the client’s invoices, always up to date',
        aliases: ['invoice', 'bill', 'racun'],
        group: 'Workspace',
        onItemClick: () => setPickingInvoice(true),
      });
    }
    if (embeds.time) {
      extra.push({
        title: 'Time report',
        subtext: 'Hours logged on this project, by task or person',
        aliases: ['time', 'hours', 'report', 'timesheet'],
        group: 'Workspace',
        onItemClick: () =>
          place({
            type: 'timeReport',
            props: {
              projectId: embeds.projectId,
              ...monthRange(),
              groupBy: 'task',
              billableOnly: false,
            },
          }),
      });
    }
    return filterSuggestionItems([...getDefaultReactSlashMenuItems(editor), ...extra], query);
  };

  const tag = (repo: Repo, kind: RepoRefKind, target: string, label: string) => {
    const url = repoRefUrl(repo.fullName, kind, target);
    if (!url) return;
    editor.insertInlineContent([
      { type: 'repoRef', props: { kind, repo: repo.fullName, label, url } },
      ' ',
    ]);
  };

  const hashItems = async (query: string): Promise<DefaultReactSuggestionItem[]> => {
    const q = query.trim();
    const items: DefaultReactSuggestionItem[] = [];
    for (const repo of repos) {
      const short = repo.fullName.split('/')[1] ?? repo.fullName;
      if (/^\d{1,7}$/.test(q)) {
        items.push(
          {
            title: `Pull request #${q}`,
            group: repo.fullName,
            onItemClick: () => tag(repo, 'pull', q, `${short}#${q}`),
          },
          {
            title: `Issue #${q}`,
            group: repo.fullName,
            onItemClick: () => tag(repo, 'issue', q, `${short}#${q}`),
          },
        );
      }
      if (/^[0-9a-f]{7,40}$/.test(q)) {
        items.push({
          title: `Commit ${q.slice(0, 7)}`,
          group: repo.fullName,
          onItemClick: () => tag(repo, 'commit', q, `${short}@${q.slice(0, 7)}`),
        });
      }
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      const paths = (await filesOf(repo))
        .filter((path) => words.every((word) => path.toLowerCase().includes(word)))
        .slice(0, 6);
      for (const path of paths) {
        items.push({
          title: path.split('/').pop() ?? path,
          subtext: path,
          group: repo.fullName,
          onItemClick: () => tag(repo, 'file', path, path.split('/').pop() ?? path),
        });
      }
    }
    return items;
  };

  return (
    <RepoContext.Provider value={{ pageId, repos, editable }}>
      <BlockNoteView
        editor={editor}
        editable={editable}
        theme={theme}
        className="radiona-editor"
        slashMenu={false}
      >
        <SuggestionMenuController
          triggerCharacter="/"
          getItems={async (query) => slashItems(query)}
        />
        {repos.length > 0 ? (
          // "#" at the start of a line is still the Markdown heading shortcut.
          <SuggestionMenuController
            triggerCharacter="#"
            minQueryLength={1}
            shouldOpen={(state) => state.selection.$from.parentOffset > 0}
            getItems={hashItems}
          />
        ) : null}
        {/* "@" suggests the people who can read this document. */}
        <SuggestionMenuController
          triggerCharacter="@"
          getItems={async (query) => {
            const q = query.toLowerCase();
            return people
              .filter((person) =>
                person.name
                  .toLowerCase()
                  .split(/\s+/)
                  .some((word) => word.startsWith(q)),
              )
              .slice(0, 8)
              .map((person) => ({
                title: person.name,
                onItemClick: () => {
                  editor.insertInlineContent([
                    { type: 'mention', props: { userId: person.id, name: person.name } },
                    ' ',
                  ]);
                  void notifyDocumentMentionAction(pageId, person.id);
                },
              }));
          }}
        />
      </BlockNoteView>
      {pickingInvoice ? (
        <InvoicePicker
          pageId={pageId}
          onPick={(invoiceId) => {
            place({ type: 'invoiceEmbed', props: { invoiceId } });
            setPickingInvoice(false);
          }}
          onClose={() => setPickingInvoice(false)}
        />
      ) : null}
      {picking ? (
        <CodeRefPicker
          pageId={pageId}
          repos={repos}
          onInsert={insertCode}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </RepoContext.Provider>
  );
}
