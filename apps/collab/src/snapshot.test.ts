import { describe, expect, it } from 'vitest';
import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { COLLAB_FRAGMENT } from '@radiona/shared';
import { docFromSnapshot, blocksToPlainText, deriveSnapshot } from './snapshot';

const editor = ServerBlockNoteEditor.create();

describe('Yjs ↔ snapshot serialization', () => {
  it('round-trips blocks through a Yjs doc and back', () => {
    const original = [
      { type: 'heading', content: 'Project brief' },
      { type: 'paragraph', content: 'Hello collaborators.' },
      { type: 'bulletListItem', content: 'First item' },
    ] as const;

    const doc = editor.blocksToYDoc([...original], COLLAB_FRAGMENT);
    const { content, text } = deriveSnapshot(doc);

    // content is a BlockNote block array
    expect(Array.isArray(content)).toBe(true);
    expect((content as unknown[]).length).toBe(3);

    // plaintext carries every line, in order, for full-text search
    expect(text).toContain('Project brief');
    expect(text).toContain('Hello collaborators.');
    expect(text).toContain('First item');
    expect(text.indexOf('Project brief')).toBeLessThan(text.indexOf('Hello collaborators.'));
  });

  it('derives empty text for an empty document', () => {
    const doc = editor.blocksToYDoc([], COLLAB_FRAGMENT);
    const { text } = deriveSnapshot(doc);
    expect(text.trim()).toBe('');
  });

  it('blocksToPlainText walks nested children', () => {
    const blocks = [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'parent' }],
        children: [{ type: 'paragraph', content: [{ type: 'text', text: 'child' }] }],
      },
    ];
    const text = blocksToPlainText(blocks);
    expect(text).toBe('parent\nchild');
  });
});

describe('docFromSnapshot', () => {
  it('round-trips a stored snapshot', () => {
    const doc = docFromSnapshot([
      { type: 'paragraph', content: [{ type: 'text', text: 'From a template', styles: {} }] },
    ]);
    expect(doc).not.toBeNull();
    if (doc) expect(deriveSnapshot(doc).text).toBe('From a template');
  });
  it('is null when there is nothing to rebuild', () => {
    expect(docFromSnapshot(null)).toBeNull();
    expect(docFromSnapshot([])).toBeNull();
  });
});

describe('mentions in documents', () => {
  it('survive the trip through Yjs and read as @Name in search text', () => {
    const blocks = [
      {
        type: 'paragraph',
        content: [
          'Over to ',
          {
            type: 'mention',
            props: { userId: '11111111-2222-4333-8444-555555555555', name: 'Ana Kovač' },
          },
          ' for review.',
        ],
      },
    ];
    const doc = docFromSnapshot(blocks);
    expect(doc).not.toBeNull();
    const { content, text } = deriveSnapshot(doc!);
    expect(text).toBe('Over to @Ana Kovač for review.');
    expect(JSON.stringify(content)).toContain('"type":"mention"');
  });
});

describe('replaceDocumentContent', () => {
  it('swaps a document’s blocks in one update that a second replica can apply', async () => {
    const Y = await import('yjs');
    const { replaceDocumentContent } = await import('./snapshot');
    const live = editor.blocksToYDoc([{ type: 'paragraph', content: 'Old text' }], COLLAB_FRAGMENT);
    // A connected editor holding the same state.
    const replica = new Y.Doc();
    Y.applyUpdate(replica, Y.encodeStateAsUpdate(live));
    const updates: Uint8Array[] = [];
    live.on('update', (update: Uint8Array) => updates.push(update));

    live.transact(() =>
      replaceDocumentContent(live, [
        { type: 'heading', content: 'Synced from GitHub' },
        { type: 'paragraph', content: 'New text' },
      ]),
    );

    expect(updates).toHaveLength(1);
    for (const update of updates) Y.applyUpdate(replica, update);
    const { text } = deriveSnapshot(replica);
    expect(text).toContain('Synced from GitHub');
    expect(text).toContain('New text');
    expect(text).not.toContain('Old text');
  });

  it('leaves the document untouched when the blocks are invalid', async () => {
    const { replaceDocumentContent } = await import('./snapshot');
    const live = editor.blocksToYDoc([{ type: 'paragraph', content: 'Keep me' }], COLLAB_FRAGMENT);
    expect(() => replaceDocumentContent(live, 'not blocks')).toThrow();
    expect(() => replaceDocumentContent(live, [{ type: 'no-such-block' }])).toThrow();
    expect(deriveSnapshot(live).text).toContain('Keep me');
  });
});

describe('repository blocks', () => {
  const codeRef = {
    type: 'codeRef',
    props: {
      repo: 'acme/site',
      path: 'src/price.ts',
      sha: '0123456789abcdef0123456789abcdef01234567',
      startLine: 3,
      endLine: 4,
      language: 'ts',
      snippet: 'export const vat = 0.25;\nexport const total = (n: number) => n * (1 + vat);',
    },
  };
  const tagged = {
    type: 'paragraph',
    content: [
      { type: 'text', text: 'Fixed in ' },
      {
        type: 'repoRef',
        props: {
          kind: 'pull',
          repo: 'acme/site',
          label: 'acme/site#42',
          url: 'https://github.com/acme/site/pull/42',
        },
      },
    ],
  };

  it('survive the live document and index their code and labels', async () => {
    const { ServerBlockNoteEditor: Server } = await import('@blocknote/server-util');
    const { editorSchema } = await import('@radiona/shared/editor');
    const appEditor = Server.create({ schema: editorSchema });
    const doc = appEditor.blocksToYDoc(
      [codeRef, tagged] as Parameters<typeof appEditor.blocksToYDoc>[0],
      COLLAB_FRAGMENT,
    );
    const { content, text } = deriveSnapshot(doc);
    const [block] = content as { type: string; props: Record<string, unknown> }[];
    expect(block?.type).toBe('codeRef');
    expect(block?.props.snippet).toContain('export const vat');
    expect(text).toContain('src/price.ts');
    expect(text).toContain('export const total');
    expect(text).toContain('Fixed in acme/site#42');

    const html = await appEditor.blocksToFullHTML(
      content as Parameters<typeof appEditor.blocksToFullHTML>[0],
    );
    expect(html).toContain(
      'https://github.com/acme/site/blob/0123456789abcdef0123456789abcdef01234567/src/price.ts#L3-L4',
    );
    expect(html).toContain('href="https://github.com/acme/site/pull/42"');
  });

  it('never renders a link that isn’t GitHub', async () => {
    const { ServerBlockNoteEditor: Server } = await import('@blocknote/server-util');
    const { editorSchema } = await import('@radiona/shared/editor');
    const appEditor = Server.create({ schema: editorSchema });
    const html = await appEditor.blocksToFullHTML([
      {
        type: 'paragraph',
        content: [
          {
            type: 'repoRef',
            props: { kind: 'file', repo: 'x/y', label: 'bad', url: 'javascript:alert(1)' },
          },
        ],
      },
      { ...codeRef, props: { ...codeRef.props, repo: 'not a repo"><script>' } },
    ] as Parameters<typeof appEditor.blocksToFullHTML>[0]);
    // Props travel as escaped data-* attributes; what matters is that no link is made.
    expect(html).not.toMatch(/href="javascript:/);
    expect(html).not.toMatch(/href="[^"]*not a repo/);
    // The quote is escaped, so the value can't break out of its attribute.
    expect(html).not.toContain('"><script>');
    expect(html).toContain('&quot;><script>');
  });
});
