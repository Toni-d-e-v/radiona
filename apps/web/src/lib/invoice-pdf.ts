import 'server-only';
import PDFDocument from 'pdfkit';
import { formatMoney } from '@radiona/shared';
import type { InvoiceLineItemRow, InvoiceRow } from '@radiona/db';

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

    const money = (cents: number) => formatMoney(cents, invoice.currency);

    doc.fontSize(20).text(orgName);
    doc.moveDown(0.3);
    doc.fontSize(14).text(`Invoice ${invoice.number}`);
    doc.fontSize(10).fillColor('#555');
    doc.text(`Bill to: ${invoice.clientName}`);
    doc.text(`Issue date: ${invoice.issueDate}   Due: ${invoice.dueDate}`);
    doc.text(`Status: ${invoice.status}`);
    doc.fillColor('#000');
    doc.moveDown();

    // Table header
    doc.fontSize(10).text('Description', 50, doc.y, { continued: true, width: 280 });
    doc.text('Qty', 330, undefined, { continued: true, width: 60 });
    doc.text('Unit', 390, undefined, { continued: true, width: 70 });
    doc.text('Amount', 460, undefined, { width: 90 });
    doc
      .moveTo(50, doc.y + 2)
      .lineTo(550, doc.y + 2)
      .stroke();
    doc.moveDown(0.5);

    for (const item of items) {
      const y = doc.y;
      doc.text(item.description, 50, y, { continued: true, width: 280 });
      doc.text(String(item.quantity), 330, undefined, { continued: true, width: 60 });
      doc.text(money(item.unitAmountCents), 390, undefined, { continued: true, width: 70 });
      doc.text(money(item.amountCents), 460, undefined, { width: 90 });
    }

    doc.moveDown();
    doc.text(`Subtotal: ${money(invoice.subtotalCents)}`, { align: 'right' });
    doc.text(`Tax: ${money(invoice.taxCents)}`, { align: 'right' });
    doc.fontSize(12).text(`Total: ${money(invoice.totalCents)}`, { align: 'right' });

    if (invoice.notes) {
      doc.moveDown().fontSize(10).fillColor('#555').text(invoice.notes);
    }

    doc.end();
  });
}
