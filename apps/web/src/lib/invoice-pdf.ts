import 'server-only';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import { formatMoney } from '@radiona/shared';
import type { InvoiceLineItemRow, InvoiceRow } from '@radiona/db';
import { formatDay, invoiceStatusLabel } from '@/lib/status';

const FONT = join(process.cwd(), 'assets/DejaVuSans.ttf');

/** Print colours: a PDF has no theme, so these are fixed. */
const INK = '#1a1a1a';
const MUTED = '#6b6b6b';
const RULE = '#e2e2e2';
const ZEBRA = '#f6f6f4';
const DEFAULT_ACCENT = '#4f46e5';

export interface InvoicePdfParty {
  name: string;
  /** Lines under the name: address, VAT number, IBAN… */
  lines: string[];
}

export interface InvoicePdfOptions {
  from: InvoicePdfParty & { logo: Buffer | null; accent: string | null };
  to: InvoicePdfParty;
  footer: string | null;
}

/** Render an invoice to a PDF buffer with pdfkit (no browser needed). */
export function generateInvoicePdf(
  invoice: InvoiceRow & { clientName: string },
  items: InvoiceLineItemRow[],
  options: InvoicePdfOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // pdfkit's built-in fonts are Latin-1 only, which mangles č, š, ž and €.
    doc.font(FONT);
    const money = (cents: number) => formatMoney(cents, invoice.currency);
    const accent = /^#[0-9a-f]{6}$/i.test(options.from.accent ?? '')
      ? (options.from.accent as string)
      : DEFAULT_ACCENT;

    const { left, right, bottom } = doc.page.margins;
    const width = doc.page.width - left - right;
    const top = doc.page.margins.top;

    // --- Header: logo or name on the left, "Invoice" and the number on the right.
    doc.rect(0, 0, doc.page.width, 6).fill(accent);
    let headerBottom = top;
    if (options.from.logo) {
      try {
        doc.image(options.from.logo, left, top, { fit: [150, 48] });
        headerBottom = top + 48;
      } catch {
        // An image pdfkit can't read: fall back to the name below.
        options.from.logo = null;
      }
    }
    if (!options.from.logo) {
      doc
        .fillColor(INK)
        .fontSize(18)
        .text(options.from.name, left, top, { width: width - 200 });
      headerBottom = doc.y;
    }
    doc
      .fillColor(MUTED)
      .fontSize(10)
      .text('INVOICE', left + width - 200, top, {
        width: 200,
        align: 'right',
        characterSpacing: 1,
      });
    doc
      .fillColor(INK)
      .fontSize(18)
      .text(invoice.number, left + width - 200, doc.y + 2, { width: 200, align: 'right' });
    doc.y = Math.max(headerBottom, doc.y) + 28;

    // --- Parties and dates, in four columns.
    const columnWidth = width / 4;
    const blockTop = doc.y;
    const party = (label: string, who: InvoicePdfParty, x: number, w: number): number => {
      doc
        .fillColor(MUTED)
        .fontSize(8.5)
        .text(label.toUpperCase(), x, blockTop, { width: w, characterSpacing: 0.5 });
      doc
        .fillColor(INK)
        .fontSize(10)
        .text(who.name, x, doc.y + 3, { width: w });
      doc.fillColor(MUTED).fontSize(9);
      for (const line of who.lines) doc.text(line, x, doc.y + 1, { width: w });
      return doc.y;
    };
    const fromBottom = party('From', options.from, left, columnWidth * 1.5 - 12);
    const toBottom = party('Bill to', options.to, left + columnWidth * 1.5, columnWidth * 1.5 - 12);
    const fact = (label: string, value: string, y: number, colour = INK): number => {
      const x = left + columnWidth * 3;
      doc.fillColor(MUTED).fontSize(8.5).text(label.toUpperCase(), x, y, {
        width: columnWidth,
        align: 'right',
        characterSpacing: 0.5,
      });
      doc
        .fillColor(colour)
        .fontSize(10)
        .text(value, x, doc.y + 3, { width: columnWidth, align: 'right' });
      return doc.y + 8;
    };
    let factY = fact('Issued', formatDay(invoice.issueDate), blockTop);
    factY = fact('Due', formatDay(invoice.dueDate), factY);
    if (invoice.status !== 'draft') fact('Status', invoiceStatusLabel(invoice.status), factY);
    doc.y = Math.max(fromBottom, toBottom, doc.y) + 24;

    // --- Line items.
    const cols = [width - 230, 50, 85, 95] as const;
    const pad = 8;
    const row = (
      cells: readonly [string, string, string, string],
      { header = false, shade = false }: { header?: boolean; shade?: boolean } = {},
    ): void => {
      doc.fontSize(header ? 8.5 : 10);
      const height =
        Math.max(
          ...cells.map((cell, i) => doc.heightOfString(cell, { width: (cols[i] ?? 0) - pad * 2 })),
        ) +
        pad * 1.5;
      if (doc.y + height > doc.page.height - bottom - 40) doc.addPage();
      const y = doc.y;
      if (shade) doc.rect(left, y, width, height).fill(ZEBRA);
      let x = left;
      cells.forEach((cell, i) => {
        const w = cols[i] ?? 0;
        doc
          .fillColor(header ? MUTED : i === 0 || i === 3 ? INK : MUTED)
          .text(header ? cell.toUpperCase() : cell, x + pad, y + pad * 0.75, {
            width: w - pad * 2,
            align: i === 0 ? 'left' : 'right',
            characterSpacing: header ? 0.5 : 0,
          });
        x += w;
      });
      doc.x = left;
      doc.y = y + height;
    };
    row(['Description', 'Qty', 'Price', 'Amount'], { header: true });
    doc
      .moveTo(left, doc.y)
      .lineTo(left + width, doc.y)
      .strokeColor(RULE)
      .lineWidth(1)
      .stroke();
    items.forEach((item, index) =>
      row(
        [
          item.description,
          String(Number(item.quantity)),
          money(item.unitAmountCents),
          money(item.amountCents),
        ],
        { shade: index % 2 === 1 },
      ),
    );
    doc
      .moveTo(left, doc.y)
      .lineTo(left + width, doc.y)
      .strokeColor(RULE)
      .stroke();

    // --- Totals, right-aligned under the amounts.
    doc.y += 12;
    const totalsX = left + width - 230;
    const total = (label: string, value: string, strong = false): void => {
      if (doc.y + 30 > doc.page.height - bottom - 40) doc.addPage();
      const y = doc.y;
      doc
        .fillColor(strong ? INK : MUTED)
        .fontSize(strong ? 12 : 10)
        .text(label, totalsX, y, { width: 120 });
      doc
        .fillColor(INK)
        .fontSize(strong ? 14 : 10)
        .text(value, totalsX + 120, y - (strong ? 1 : 0), { width: 110, align: 'right' });
      doc.y = y + (strong ? 22 : 16);
    };
    const rate =
      invoice.subtotalCents > 0 && invoice.taxCents > 0
        ? ` (${Number(((invoice.taxCents / invoice.subtotalCents) * 100).toFixed(2))}%)`
        : '';
    total('Subtotal', money(invoice.subtotalCents));
    total(`Tax${rate}`, money(invoice.taxCents));
    doc
      .moveTo(totalsX, doc.y)
      .lineTo(left + width, doc.y)
      .strokeColor(accent)
      .lineWidth(1.5)
      .stroke();
    doc.y += 8;
    total('Total due', money(invoice.totalCents), true);

    // --- Notes, then the footer on every page.
    if (invoice.notes) {
      doc.y += 16;
      doc.fillColor(MUTED).fontSize(8.5).text('NOTES', left, doc.y, { characterSpacing: 0.5 });
      doc
        .fillColor(INK)
        .fontSize(10)
        .text(invoice.notes, left, doc.y + 3, { width: width * 0.7 });
    }

    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i += 1) {
      doc.switchToPage(pages.start + i);
      // Writing inside the bottom margin would otherwise start a new page.
      doc.page.margins.bottom = 0;
      const y = doc.page.height - bottom + 10;
      doc
        .moveTo(left, y - 8)
        .lineTo(left + width, y - 8)
        .strokeColor(RULE)
        .lineWidth(0.5)
        .stroke();
      if (options.footer) {
        doc
          .fillColor(MUTED)
          .fontSize(8.5)
          .text(options.footer, left, y, { width: width - 60, lineBreak: true, height: 30 });
      }
      if (pages.count > 1) {
        doc
          .fillColor(MUTED)
          .fontSize(8.5)
          .text(`${i + 1} / ${pages.count}`, left + width - 50, y, { width: 50, align: 'right' });
      }
    }

    doc.end();
  });
}
