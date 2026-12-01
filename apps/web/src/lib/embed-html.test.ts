import { describe, expect, it } from 'vitest';
import { ServerBlockNoteEditor } from '@blocknote/server-util';
import { editorSchema } from '@radiona/shared/editor';
import {
  findEmbedPlaceholders,
  invoiceEmbedHtml,
  replaceEmbedPlaceholders,
  timeReportHtml,
} from './embed-html';

const editor = ServerBlockNoteEditor.create({ schema: editorSchema });
const INVOICE = '7f0c1e8a-3b8e-4a43-9a52-2d6f1f0e9c11';
const PROJECT = '0b1c2d3e-4f50-4617-8899-aabbccddeeff';

async function renderDoc(): Promise<string> {
  return editor.blocksToFullHTML([
    { type: 'paragraph', content: 'Before' },
    { type: 'invoiceEmbed', props: { invoiceId: INVOICE } },
    {
      type: 'timeReport',
      props: {
        projectId: PROJECT,
        from: '2026-11-01',
        to: '2026-11-30',
        groupBy: 'user',
        billableOnly: true,
      },
    },
    { type: 'paragraph', content: 'After' },
  ] as Parameters<typeof editor.blocksToFullHTML>[0]);
}

describe('embed placeholders', () => {
  it('are found in real rendered documents, with their settings', async () => {
    const found = findEmbedPlaceholders(await renderDoc());
    expect(found).toEqual([
      { kind: 'invoice', attrs: { ref: INVOICE } },
      {
        kind: 'time',
        attrs: {
          ref: PROJECT,
          from: '2026-11-01',
          to: '2026-11-30',
          'group-by': 'user',
          'billable-only': '1',
        },
      },
    ]);
  });

  it('are replaced in order, leaving the rest of the document alone', async () => {
    const html = replaceEmbedPlaceholders(await renderDoc(), ['<p>A</p>', '<p>B</p>']);
    expect(html).toContain('Before');
    expect(html).toContain('After');
    expect(html.indexOf('<p>A</p>')).toBeLessThan(html.indexOf('<p>B</p>'));
    expect(findEmbedPlaceholders(html)).toHaveLength(0);
  });

  it('keep billing data out of the stored snapshot and its search text', async () => {
    const html = await renderDoc();
    expect(html).not.toMatch(/\d+[.,]\d{2}/);
  });
});

describe('embed HTML', () => {
  it('escapes everything it prints', () => {
    const html = invoiceEmbedHtml({
      view: 'client',
      id: INVOICE,
      number: '<b>1</b>',
      status: 'sent',
      clientName: 'Acme <script>',
      issueDate: '2026-11-01',
      dueDate: '2026-11-15',
      currency: 'EUR',
      items: [
        { description: '"><img src=x onerror=alert(1)>', quantity: '2.00', amountCents: 5000 },
      ],
      subtotalCents: 5000,
      taxCents: 0,
      totalCents: 5000,
    });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<b>1</b>');
    // The client view links nowhere inside the staff app.
    expect(html).not.toContain('href="/invoices/');
  });

  it('shows totals in a time report and says when nothing was logged', () => {
    const base = {
      view: 'client' as const,
      from: '2026-11-01',
      to: '',
      groupBy: 'task' as const,
      billableOnly: false,
    };
    expect(
      timeReportHtml({
        ...base,
        rows: [{ label: 'Design', totalMinutes: 90, billableMinutes: 60 }],
        totalMinutes: 90,
        billableMinutes: 60,
      }),
    ).toContain('1h 30m');
    expect(timeReportHtml({ ...base, rows: [], totalMinutes: 0, billableMinutes: 0 })).toContain(
      'No time logged',
    );
  });
});
