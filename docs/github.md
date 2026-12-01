# GitHub

Link a project's repositories to put code into documents and keep a docs folder
in sync with pages.

## Connect GitHub (owner)

**Settings → GitHub.** Paste a fine-grained personal access token with read
access to _Contents_ and _Metadata_ on the repositories you need. Add read and
write on _Webhooks_ if radiona should set up docs sync by itself. The token is
stored encrypted and only the owner sees the page.

## Link a repository

On a project, open **Code** and enter `owner/name` or the repository's link.
Anyone who can edit the project can link and unlink; the whole team on the
project can use its code in documents. Client guests never see this tab or any
repository data beyond what a document shows them.

## Code in documents

- Type **/** and choose **Code from a repository**. Pick a file and a line range
  (click a line number, shift-click to extend). The lines are copied into the
  document, pinned to the commit they came from, with a link to exactly those
  lines on GitHub. **Update to latest** re-reads the same lines at the branch head.
- Type **#** after a word to tag a file, a commit (`#abc1234`), a pull request or
  an issue (`#42`). At the start of a line `#` stays the heading shortcut.

Because the lines live in the document, a client or public page shows them
without anyone needing access to the repository: check what you paste.

## Docs sync

With **Mirror the docs folder** on, every Markdown file under the folder
(`docs` by default, empty for the whole repository) becomes an internal page
under **Docs · repo**, with a page per subfolder. A push to the default branch
that touches those files updates the pages; open editors see the change at once.
Files removed from the repository archive their pages. Edits made in radiona are
replaced by the next push, so change the files instead.

Sync runs as the person who linked the repository. If they lose edit access to
the project, sync stops with a message on the Code tab; link it again.

If radiona couldn't create the webhook (the token has no webhook permission, or
the instance isn't on HTTPS), the Code tab shows the payload URL and secret to
add by hand: content type `application/json`, push events only. **Sync now**
works either way.

## Committing edits back

On a synced page, anyone who can change the project's repositories sees
**Commit to GitHub**. It saves the page as its file on the default branch, with
the title as the file's first heading, in one commit with your message. The
next push then has nothing to replace.

If someone pushed to that file after the last sync, radiona refuses rather than
losing their change. Sync first, or tick **Overwrite the newer version on
GitHub** to replace it on purpose. The GitHub token needs *Contents: read and
write* for this.
