import { BlockNoteSchema, createInlineContentSpec } from '@blocknote/core';

/**
 * What a document may contain, beyond BlockNote's defaults. The browser editor,
 * the collab server that snapshots documents and the server that renders public
 * pages all build their editor from this, so none of them meets a node it
 * doesn't know.
 */

/** "@Ana Kovač" in a document: who was meant, and the name shown. */
export const mentionSpec = createInlineContentSpec(
  {
    type: 'mention',
    propSchema: {
      userId: { default: '' },
      name: { default: '' },
    },
    content: 'none',
  },
  {
    render: (inline) => {
      const span = document.createElement('span');
      span.className = 'radiona-mention';
      span.dataset.userId = inline.props.userId;
      span.textContent = `@${inline.props.name}`;
      return { dom: span };
    },
  },
);

export const editorSchema = BlockNoteSchema.create().extend({
  inlineContentSpecs: { mention: mentionSpec },
});
