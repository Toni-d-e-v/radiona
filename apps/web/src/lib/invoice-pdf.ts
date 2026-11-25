import 'server-only';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import { formatMoney } from '@radiona/shared';
import { formatDay, invoiceStatusLabel } from '@/lib/status';
import type { InvoiceLineItemRow, InvoiceRow } from '@radiona/db';

const FONT_PATH = join(process.cwd(), 'assets/DejaVuSans.ttf');

/** Render an invoice to a PDF buffer with pdfkit (no browser needed). */
export function generateInvoicePdf(
  invoice: InvoiceRow & { clientName: string },
  items: InvoiceLineItemRow[],
  orgName: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // pdfkit's built-in fonts are Latin-1 only, which mangles č, š, ž and €.
    doc.font(FONT_PATH);
    const money = (cents: number) => formatMoney(cents, invoice.currency);

    doc.fontSize(20).text(orgName);
    doc.moveDown(0.3);
    doc.fontSize(14).text(`Invoice ${invoice.number}`);
    doc.fontSize(10).fillColor('#555');
    doc.text(`Bill to: ${invoice.clientName}`);
    doc.text(`Issue date: ${formatDay(invoice.issueDate)}   Due: ${formatDay(invoice.dueDate)}`);
    doc.text(`Status: ${invoiceStatusLabel(invoice.status)}`);
    doc.fillColor('#000');
    doc.moveDown();

    const { left } = doc.page.margins;
    const width = doc.page.width - left - doc.page.margins.right;
    const widths = [width - 250, 50, 100, 100] as const;

    // Explicit coordinates per cell: pdfkit's `continued` flows text and ignores the
    // column it was asked for, which pushed amounts off the page.
    const row = (cells: readonly [string, string, string, string]): void => {
      const height = Math.max(
        ...cells.map((cell, i) => doc.heightOfString(cell, { width: (widths[i] ?? 0) - 8 })),
      );
      if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
      const y = doc.y;
      let x = left;
      cells.forEach((cell, i) => {
        const cellWidth = widths[i] ?? 0;
        doc.text(cell, x, y, { width: cellWidth - 8, align: i === 0 ? 'left' : 'right' });
        x += cellWidth;
      });
      doc.x = left;
      doc.y = y + height + 5;
    };

    doc.fontSize(10);
    row(['Description', 'Qty', 'Unit', 'Amount']);
    doc
      .moveTo(left, doc.y)
      .lineTo(left + width, doc.y)
      .stroke();
    doc.y += 6;
    for (const item of items) {
      row([
        item.description,
        String(Number(item.quantity)),
        money(item.unitAmountCents),
        money(item.amountCents),
      ]);
    }

    doc.moveDown();
    doc.text(`Subtotal: ${money(invoice.subtotalCents)}`, { align: 'right' });
    doc.text(`Tax: ${money(invoice.taxCents)}`, { align: 'right' });
    doc.fontSize(12).text(`Total: ${money(invoice.totalCents)}`, { align: 'right' });

    if (invoice.notes) {
      doc.moveDown().fontSize(10).fillColor('#555').text(invoice.notes, left, undefined, { width });
    }

    doc.end();
  });
}
