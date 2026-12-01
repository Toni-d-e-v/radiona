import { BlockNoteSchema, createBlockSpec, createInlineContentSpec } from '@blocknote/core';
import { codeRefPermalink, repoRefKinds } from './code-ref';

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

/**
 * A tag for something in a linked GitHub repository, typed after `#`: a file, a
 * commit, a pull request or an issue. It stores the label and link only, so a
 * reader without repository access still sees what was meant.
 */
export const repoRefSpec = createInlineContentSpec(
  {
    type: 'repoRef',
    propSchema: {
      kind: { default: 'file', values: repoRefKinds },
      repo: { default: '' },
      label: { default: '' },
      url: { default: '' },
    },
    content: 'none',
  },
  {
    render: (inline) => {
      const link = document.createElement('a');
      link.className = 'radiona-reporef';
      link.dataset.kind = inline.props.kind;
      link.textContent = inline.props.label;
      link.title = inline.props.repo;
      if (/^https:\/\/github\.com\//.test(inline.props.url)) {
        link.href = inline.props.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      return { dom: link };
    },
  },
);

/**
 * An excerpt of a file in a linked repository, pinned to a commit. The lines are
 * copied into the document when it's inserted (and on "Update"), so public and
 * portal views never reach GitHub and the excerpt doesn't change under readers.
 */
// Literal type and content, widened defaults: a default of '' must type the prop
// as string, not as the empty string.
export const codeRefConfig = {
  type: 'codeRef' as const,
  propSchema: {
    repo: { default: '' },
    path: { default: '' },
    sha: { default: '' },
    startLine: { default: 1 },
    endLine: { default: 1 },
    language: { default: '' },
    snippet: { default: '' },
  },
  content: 'none' as const,
};

export const codeRefSpec = createBlockSpec(codeRefConfig, {
  render: (block) => {
    const { repo, path, sha, startLine, endLine, language, snippet } = block.props;
    const figure = document.createElement('figure');
    figure.className = 'radiona-coderef';
    const caption = document.createElement('figcaption');
    const link = document.createElement('a');
    const lines = startLine === endLine ? `L${startLine}` : `L${startLine}–${endLine}`;
    link.textContent = `${repo} · ${path} · ${lines}`;
    const permalink = codeRefPermalink({ repo, path, sha, startLine, endLine });
    if (permalink) {
      link.href = permalink;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    caption.append(link);
    if (sha) {
      const commit = document.createElement('span');
      commit.className = 'radiona-coderef-sha';
      commit.textContent = sha.slice(0, 7);
      caption.append(commit);
    }
    const pre = document.createElement('pre');
    const code = document.createElement('code');
    if (language) code.className = `language-${language}`;
    code.textContent = snippet;
    pre.append(code);
    figure.append(caption, pre);
    return { dom: figure };
  },
});

/**
 * An invoice or a time report placed in a document. Only ids and settings are
 * stored, never amounts, so nothing billing-related lands in the snapshot or in
 * search. Every view fills the data in for its viewer (see `hydrateEmbeds` and
 * the access rules in access/embeds.ts); here it renders a placeholder that the
 * server recognises by `data-radiona-embed`.
 */
export const invoiceEmbedConfig = {
  type: 'invoiceEmbed' as const,
  propSchema: {
    invoiceId: { default: '' },
  },
  content: 'none' as const,
};

export const timeReportConfig = {
  type: 'timeReport' as const,
  propSchema: {
    projectId: { default: '' },
    /** yyyy-mm-dd, inclusive; empty means open-ended. */
    from: { default: '' },
    to: { default: '' },
    groupBy: { default: 'task', values: ['task', 'user'] as const },
    billableOnly: { default: false },
  },
  content: 'none' as const,
};

function placeholder(kind: string, attributes: Record<string, string>, text: string): HTMLElement {
  const div = document.createElement('div');
  div.className = 'radiona-embed';
  div.dataset.radionaEmbed = kind;
  for (const [key, value] of Object.entries(attributes)) div.setAttribute(`data-${key}`, value);
  div.textContent = text;
  return div;
}

export const invoiceEmbedSpec = createBlockSpec(invoiceEmbedConfig, {
  render: (block) => ({
    dom: placeholder('invoice', { ref: block.props.invoiceId }, 'Invoice'),
  }),
});

export const timeReportSpec = createBlockSpec(timeReportConfig, {
  render: (block) => ({
    dom: placeholder(
      'time',
      {
        ref: block.props.projectId,
        from: block.props.from,
        to: block.props.to,
        'group-by': block.props.groupBy,
        'billable-only': block.props.billableOnly ? '1' : '0',
      },
      'Time report',
    ),
  }),
});

export const editorSchema = BlockNoteSchema.create().extend({
  blockSpecs: {
    codeRef: codeRefSpec(),
    invoiceEmbed: invoiceEmbedSpec(),
    timeReport: timeReportSpec(),
  },
  inlineContentSpecs: { mention: mentionSpec, repoRef: repoRefSpec },
});

export { codeRefPermalink, repoRefKinds, repoRefUrl, type RepoRefKind } from './code-ref';
export { blocksToPlainText } from './plain-text';
