'use client';

import { useEffect, useState } from 'react';
import { createReactBlockSpec } from '@blocknote/react';
import { invoiceEmbedConfig, timeReportConfig } from '@radiona/shared/editor';
import { invoiceEmbedHtmlAction, timeReportHtmlAction } from '@/server/embed-actions';
import { useRepoContext } from './repo-context';

/**
 * The editor's view of invoice and time report blocks: the same markup readers
 * get (lib/embed-html.ts), fetched for the author with the same access rules.
 * The block itself stores only ids and settings.
 */

function useEmbedHtml(load: () => Promise<string>, key: string): string | null {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setHtml(null);
    void load().then((next) => {
      if (live) setHtml(next);
    });
    return () => {
      live = false;
    };
    // `key` captures everything `load` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return html;
}

function Loading({ label }: { label: string }) {
  return (
    <div className="radiona-embed radiona-embed-empty">
      <p className="radiona-embed-title">{label}</p>
      <p>Loading…</p>
    </div>
  );
}

export const invoiceEmbedBlock = createReactBlockSpec(invoiceEmbedConfig, {
  render: function InvoiceEmbedView({ block }) {
    const { pageId } = useRepoContext();
    const { invoiceId } = block.props;
    const html = useEmbedHtml(
      () => invoiceEmbedHtmlAction(pageId, invoiceId),
      `${pageId}:${invoiceId}`,
    );
    return (
      <div contentEditable={false} className="w-full">
        {html === null ? (
          <Loading label="Invoice" />
        ) : (
          <div dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </div>
    );
  },
});

export const timeReportBlock = createReactBlockSpec(timeReportConfig, {
  render: function TimeReportView({ block, editor }) {
    const { pageId, editable } = useRepoContext();
    const { projectId, from, to, groupBy, billableOnly } = block.props;
    const html = useEmbedHtml(
      () => timeReportHtmlAction(pageId, { projectId, from, to, groupBy, billableOnly }),
      [pageId, projectId, from, to, groupBy, billableOnly].join(':'),
    );
    const set = (props: Partial<typeof block.props>) => editor.updateBlock(block, { props });
    return (
      <div contentEditable={false} className="flex w-full flex-col gap-2">
        {editable ? (
          <div className="radiona-embed-controls">
            <label>
              From
              <input type="date" value={from} onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label>
              To
              <input type="date" value={to} onChange={(e) => set({ to: e.target.value })} />
            </label>
            <label>
              By
              <select
                value={groupBy}
                onChange={(e) => set({ groupBy: e.target.value === 'user' ? 'user' : 'task' })}
              >
                <option value="task">Task</option>
                <option value="user">Person</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={billableOnly}
                onChange={(e) => set({ billableOnly: e.target.checked })}
              />
              Billable only
            </label>
          </div>
        ) : null}
        {html === null ? (
          <Loading label="Time report" />
        ) : (
          <div dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </div>
    );
  },
});
