# Documents

Documents are where a project's thinking lives: briefs, plans, meeting notes,
specs. Everyone on the project can write in the same document at the same time,
and sees each other's cursors.

## Writing

Type **/** for the block menu: headings, lists, checklists, quotes, tables,
code, images. Markdown shortcuts work as you type, for example `## ` for a
heading, `- ` for a list or ` ```js ` followed by a space for a code block.

Code blocks are highlighted, and the language can be changed on the block.

Changes save on their own. The line under the title says **All changes saved**,
or tells you when you are offline and changes are waiting.

## Pasting and importing

Paste Markdown from anywhere, including Notion, ChatGPT or a text editor, and it
arrives as formatting: headings, lists, links and code blocks, not as `#` and
backticks.

To bring whole files in:

- **In a document**, use **Import** in the toolbar. An empty document is
  filled; otherwise the file is added at the end.
- **On the Docs tab**, use **Import**, or drag `.md`, `.mdx` or `.txt` files from
  your computer onto the list. Drop them on a document to put them inside it.

A file that starts with a `# Heading` takes it as its title.

## Exporting

**Export** in the document toolbar downloads the document as Markdown (`.md`) or
HTML.

## Organising documents

The **Docs** tab works like a file manager:

- Documents can sit inside other documents. Open and close them with the arrow.
- Drag a document onto the top, middle or bottom of another to place it above,
  inside or below it. Drag it to **Move to the top level** to take it out.
- Type in **Filter documents** to find one by title. To search inside documents,
  use **Search** in the sidebar.
- **Archived** shows archived documents, which can be restored or deleted for
  good.

The same tree, with the same drag and drop, is in the sidebar under each project.

## Images and comments

Drop or paste an image into a document to place it there. Comments sit under
each document; they can carry images too, which open large when clicked.

Type **@** in a comment to mention someone. They get a notification, and an
email if they have email notifications on.

## Visibility and public links

The visibility chip in the toolbar sets who can read the document. See
[Who sees what](./permissions.md).

**Share** publishes a document at a public link. You can set a password and an
expiry date, and unpublish at any time. Public pages show your logo and colors,
and can be served on your own domain (see [Administration](./administration.md)).

## Invoices and time reports in a document

Type **/** in a document:

- **Invoice** (owners and admins) places one of the client's invoices. It always
  shows the invoice as it is now: number, status, lines and total.
- **Time report** (anyone who sees the project's time) places the hours logged
  on this project. Pick the period, group by task or person, and choose whether
  to count billable time only, right in the block.

The document stores only which invoice or which period, never the amounts, so
what each reader sees is worked out when they open it:

| Reader                                  | Invoice                                  | Time report                               |
| --------------------------------------- | ---------------------------------------- | ----------------------------------------- |
| Owner, admin                            | Everything, drafts too                   | Everything                                |
| Team member who sees the project's time | Not shown                                | Everything                                |
| Client, on a Client or Public page      | Their own invoice once it's sent or paid | Hours by task; no names, rates or amounts |
| Anyone with a public link               | Not shown                                | Not shown                                 |

Where a reader may not see one, they get a quiet "Not available here."
