'use client';

import { useState } from 'react';
import { createReactBlockSpec } from '@blocknote/react';
import { codeRefConfig, codeRefPermalink } from '@radiona/shared/editor';
import { readRepoFileAction } from '@/server/code-actions';
import { useRepoContext } from './repo-context';

/**
 * The browser's view of a code excerpt: the same block type and props the server
 * renders, plus an "Update to latest" button that re-reads the same lines at the
 * branch head. Readers without the repository see the pinned copy, as on the server.
 */
export const codeRefBlock = createReactBlockSpec(codeRefConfig, {
  render: function CodeRefView({ block, editor }) {
    const { pageId, repos, editable } = useRepoContext();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { repo, path, sha, startLine, endLine, language, snippet } = block.props;
    const linked = repos.find((r) => r.fullName.toLowerCase() === repo.toLowerCase());
    const permalink = codeRefPermalink({ repo, path, sha, startLine, endLine });
    const lines = startLine === endLine ? `L${startLine}` : `L${startLine}–${endLine}`;

    async function refresh() {
      if (!linked) return;
      setBusy(true);
      setError(null);
      try {
        const result = await readRepoFileAction({ pageId, repoId: linked.id, path });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        const total = result.data.lines.length;
        const start = Math.min(startLine, Math.max(total, 1));
        const end = Math.min(Math.max(endLine, start), Math.max(total, 1));
        editor.updateBlock(block, {
          props: {
            sha: result.data.sha,
            startLine: start,
            endLine: end,
            snippet: result.data.lines.slice(start - 1, end).join('\n'),
          },
        });
      } finally {
        setBusy(false);
      }
    }

    return (
      <figure className="radiona-coderef" contentEditable={false}>
        <figcaption>
          {permalink ? (
            <a href={permalink} target="_blank" rel="noopener noreferrer">
              {repo} · {path} · {lines}
            </a>
          ) : (
            <span>
              {repo} · {path} · {lines}
            </span>
          )}
          {sha ? <span className="radiona-coderef-sha">{sha.slice(0, 7)}</span> : null}
          {editable && linked ? (
            <button
              type="button"
              className="radiona-coderef-update"
              onClick={() => void refresh()}
              disabled={busy}
            >
              {busy ? 'Updating…' : 'Update to latest'}
            </button>
          ) : null}
        </figcaption>
        {error ? (
          <p role="alert" className="radiona-coderef-error">
            {error}
          </p>
        ) : null}
        <pre>
          <code className={language ? `language-${language}` : undefined}>{snippet}</code>
        </pre>
      </figure>
    );
  },
});
