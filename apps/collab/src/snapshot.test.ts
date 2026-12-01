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
