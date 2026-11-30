# Time and invoices

Time tracking and invoicing are for owners and admins, and for the people who
log their own hours.

## Tracking time

On a project's **Time** tab:

- **Start timer** runs a clock until you stop it. One timer runs at a time; it
  also shows in the sidebar.
- **Add entry** logs time after the fact. Type hours the way you would say them:
  `1.5`, `1,5`, `1:30`, `1h 30m` or `45m`.
- Entries can be billable or not, and linked to a task.

## Rates

- **Settings → Organization → Default hourly rate** applies to everything.
- A project can have its own rate, under **Edit project**.
- A single entry can override both.

Changing a rate later doesn't change entries already logged with a rate.

## Making an invoice

On **Invoices**, choose **New invoice** (or **Invoice billable time** on a
project's Time tab):

1. Pick the client. Their unbilled time appears, with the total.
2. Narrow it to a project or a period, such as last month. Untick any entry you
   don't want to bill.
3. Add your own lines, such as hosting. **Add hours** bills a fixed number of
   hours on a project at its rate, without using tracked time.
4. Check the tax, dates and notes, then **Create draft**.

Only the time you ticked is marked as invoiced. The same hours can never be
billed twice.

## Drafts, sending and payment

- A draft can be edited with **Edit**: dates, currency, tax, notes and lines.
  Removing a line that came from tracked time makes that time billable again.
- **Mark as sent**, then **Mark as paid**, as things happen. Owners and admins
  are notified.
- **Void** cancels an invoice for good and releases its time. To start again,
  use **Duplicate as draft**.
- **PDF** downloads the invoice with your details, logo, tax and footer.

Your details, footer, default tax and payment terms are set in
**Settings → Invoices**, with a live preview.

radiona does not collect payments. Invoices are documents; how the client pays
is up to you.
