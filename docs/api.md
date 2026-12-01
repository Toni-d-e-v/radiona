# API

radiona has a small REST API for scripts, the GitHub docs sync and AI assistants.
Everything runs as a person: a token can do exactly what its owner can do in the
app, no more.

## Tokens

Make one under **Settings → Account → API tokens**. Give it a name, pick
**Read and write** or **Read only**, and optionally an expiry. The token
(`rdn_…`) is shown once; radiona keeps only a hash. Revoking a token stops it
immediately. Only the team (staff) can make tokens; the owner can revoke anyone's.

Send it on every request:

```sh
curl -H "Authorization: Bearer rdn_…" https://radiona.example.com/api/v1/me
```

Requests are limited to 600 a minute per token. The demo has no API.

## Endpoints

All bodies are JSON. Errors come back as `{ "error": "…" }` with a 4xx status.
Something you can't see is reported as `404`, not `403`, so its existence doesn't leak.

| Method | Path                         | What it does                                                                                               |
| ------ | ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| GET    | `/api/v1/me`                 | Who the token acts as and its scope                                                                        |
| GET    | `/api/v1/clients`            | Clients you can see                                                                                        |
| POST   | `/api/v1/clients`            | Create a client (owner/admin): `{ name, contactName?, contactEmail?, description?, website? }`             |
| GET    | `/api/v1/projects`           | Projects you can see                                                                                       |
| POST   | `/api/v1/projects`           | Create a project (owner/admin): `{ clientId, name, description?, status? }`                                |
| GET    | `/api/v1/projects/:id/pages` | Documents you can read in a project                                                                        |
| POST   | `/api/v1/projects/:id/pages` | New document: `{ title, markdown?, parentId?, visibility? }` (`private`, `internal` (default) or `client`) |
| GET    | `/api/v1/pages/:id`          | A document with its content as `markdown`                                                                  |
| PATCH  | `/api/v1/pages/:id`          | `{ title?, markdown? }` — `markdown` replaces the whole document                                           |
| GET    | `/api/v1/projects/:id/tasks` | Tasks you can see                                                                                          |
| POST   | `/api/v1/projects/:id/tasks` | `{ title, description?, status?, priority?, dueDate? }`                                                    |
| PATCH  | `/api/v1/tasks/:id`          | Any of `title`, `description`, `status`, `priority`, `dueDate`                                             |
| GET    | `/api/v1/projects/:id/repos` | Linked GitHub repositories                                                                                 |
| POST   | `/api/v1/projects/:id/repos` | Link one: `{ repo, docsPath?, docsSync? }` (needs project write)                                           |
| POST   | `/api/v1/repos/:id/sync`     | Sync its docs now and report what changed                                                                  |
| GET    | `/api/v1/search?q=…`         | Search pages, tasks and comments you can see                                                               |

### Writing a document

`PATCH /api/v1/pages/:id` with `markdown` replaces the whole document. The change
goes through the live editing session, so anyone with the page open sees it at
once and nothing they typed earlier comes back. Conversion is markdown-shaped:
headings, lists, code, tables, links and images survive; colours and column
widths don't. Edits someone makes after your write are kept.

Making a document visible to the client follows the same rule as in the app:
you need the right to share on that project.

## MCP (AI assistants)

`/api/mcp` speaks the Model Context Protocol over HTTP, with the same tokens.
Add it to Claude Code:

```sh
claude mcp add --transport http radiona https://radiona.example.com/api/mcp \
  --header "Authorization: Bearer rdn_…"
```

| Tool                                                                                | Does                                               |
| ----------------------------------------------------------------------------------- | -------------------------------------------------- |
| `list_clients`, `list_projects`, `search`                                           | Find your way around                               |
| `list_pages`, `read_page`                                                           | Documents as Markdown                              |
| `list_tasks`, `time_report`                                                         | Tasks; hours by task or person (needs time access) |
| `list_repositories`, `list_code_files`, `read_code`, `link_repository`, `sync_docs` | Code in the project's linked GitHub repositories   |
| `list_invoices`, `get_invoice`                                                      | Invoices (owners and admins)                       |
| `create_page`, `update_page`                                                        | Write documents; open editors update live          |
| `create_task`, `update_task`                                                        | Write tasks                                        |
| `create_client`, `create_project`                                                   | Owners and admins                                  |

A read-only token only offers the read tools. The server is stateless: no
sessions, no streaming; every call is a single JSON answer.

## Self-hosting note

The web app reaches the collab server directly for writes, at
`COLLAB_INTERNAL_URL` (compose sets `http://collab:1234`). That path,
`/internal/`, needs a token signed with `COLLAB_SECRET`; you can still keep
your reverse proxy from forwarding it:

```nginx
location /internal/ { return 404; }
```
