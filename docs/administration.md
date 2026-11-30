# Administration

Settings live under **Settings** in the sidebar. What you see depends on your
role.

| Tab              | Who          | What it holds                                                          |
| ---------------- | ------------ | ---------------------------------------------------------------------- |
| **Account**      | Everyone     | Your name, photo, password and email notifications. Affects only you.  |
| **Organization** | Owner, admin | Workspace name, default currency and default hourly rate.              |
| **Branding**     | Owner, admin | Logo, accent color and brand domain.                                   |
| **Invoices**     | Owner, admin | Your details, footer, default tax and payment terms, with a preview.   |
| **Members**      | Owner, admin | Invite teammates and change roles.                                     |
| **Email**        | Owner        | SMTP server for invitations and notifications.                         |
| **Storage**      | Owner        | Where uploads are kept: this server's disk or an S3-compatible bucket. |

## Brand domain

Set a **brand domain** such as `docs.agency.com` and point it at your install.
Public document links are then generated on that domain, with your logo and
colors.

## Email

Without an SMTP server, radiona writes emails to its log instead of sending
them. Fill in **Settings → Email**, then use **Send a test email to me**. The
password is stored encrypted. Values set here take priority over the `SMTP_*`
environment variables.

## Storage

**Settings → Storage** switches between this server's disk and S3, MinIO, R2 or
any S3-compatible service. The secret key is stored encrypted. **Test storage**
writes, reads and deletes a small file to prove it works.

Files uploaded before a switch stay where they were and keep working; new
uploads go to the new place. Until you save this page, the `STORAGE_DRIVER` and
`S3_*` environment variables decide.

## Projects and clients

- **Edit project** changes the name, description, status and hourly rate. Set
  the status to **Archived** to hide a project but keep everything.
- **Delete project**, in the project's menu, removes it with its documents,
  tasks, comments, files and time for good. Invoices stay. Owners and admins
  only, and you type the project's name to confirm.
- Clients can be archived and restored from their page.

## Activity

**Activity** in the sidebar lists what happened across the workspace; each
project has its own Activity tab. Entries link to what they are about.
