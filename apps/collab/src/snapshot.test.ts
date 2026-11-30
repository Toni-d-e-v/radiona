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
