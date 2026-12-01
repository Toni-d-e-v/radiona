# radiona

A self-hosted, open-source **client workspace for agencies**: clients → projects
→ pages (real-time block editor), tasks, a client portal, comments, files,
search, time tracking, and invoicing. Single-tenant — every agency runs its own
instance with one `docker compose up`.

> **License:** AGPL-3.0-only. If you run a modified version as a network
> service, you must offer that modified source to its users. See
> [`LICENSE`](./LICENSE) and [AGPL compliance](#agpl-compliance).

## Features

- **Clients & projects** with per-project membership roles (`lead`, `member`, `client_guest`).
- **Pages** — a BlockNote block editor with real-time multi-user editing over Yjs
  (Hocuspocus), nesting, and a four-level visibility ladder.
- **Public pages** — publish any page to a shareable link with optional password
  and expiry, rendered server-side under your own brand domain.
- **Tasks** — per-project table + drag-and-drop board, plus a global
  cross-project table with filters.
- **Client portal** — client guests get a scoped view: only their projects,
  `client`/`public` pages, and `client_visible` tasks.
- **Comments** (threaded, with `@`-mentions), **file attachments**, **full-text
  search**, **activity feeds**, and **notifications** (in-app + email).
- **Project templates** — save a project's page tree + task set and clone it.
- **Time tracking & invoicing** — timers, manual entries, billable rates, time
  reports, invoices generated from billable time, and PDF export.
- **GitHub** — link repositories to a project, place code excerpts pinned to a
  commit (`/`), tag files, commits, PRs and issues (`#`), and mirror a repo's
  `docs/` folder into pages on every push. See [docs/github.md](docs/github.md).
- **Invoice and time report blocks** — placed in any document, filled in per
  reader at render time, so a client only ever sees what they may.
- **API & MCP** — personal API tokens, a REST API (`/api/v1`) and an MCP server
  (`/api/mcp`) for AI assistants, all under the token owner's permissions. See
  [docs/api.md](docs/api.md).

## Security model

Authorization is **server-side on every read and mutation**, routed through a
single `canAccess(user, resource, action)` helper in `packages/shared`. The web
app and the collab server import the same helper, so real-time editing enforces
identical rules. Hiding a UI control is never the boundary.

The page visibility ladder is `private → internal → client → public`. A client
guest never receives `internal`/`private` data, and public routes never query
siblings they shouldn't expose. The `canAccess` matrix is a release blocker — a
failing cell blocks merge.

## Stack

TypeScript (strict) · Next.js (App Router, RSC) · Tailwind CSS · BlockNote over
Yjs · Hocuspocus (collab server) · PostgreSQL 16 · Drizzle ORM + drizzle-kit ·
Auth.js (credentials) · Nodemailer/SMTP · storage abstraction (local | S3/MinIO) ·
pnpm workspaces · Vitest + Playwright · Docker.

## Repository layout

```
apps/
  web/        Next.js UI, server actions, route handlers
  collab/     Hocuspocus Yjs websocket server
  site/       Public landing page (static export to apps/site/out)
packages/
  db/         Drizzle schema, client, migrations, seed (all DB access lives here)
  shared/     zod schemas, permission logic (canAccess), shared types/constants
docker/       Dockerfiles + docker-compose.yml
```

## Quick start (self-host)

Requires Docker with Compose v2.

```bash
git clone <your-fork> radiona && cd radiona
cp .env.example .env
# Edit .env — at minimum set AUTH_SECRET, COLLAB_SECRET and ENCRYPTION_KEY
docker compose -f docker/docker-compose.yml up -d
```

Then open <http://localhost:3000> and complete the **first-run owner signup**.
That first account becomes the instance owner; afterwards, signup is closed and
new users join by invitation.

Health check: `curl http://localhost:3000/healthz` → `{"status":"ok"}`.

> Using the legacy standalone binary? Substitute
> `docker-compose -f docker/docker-compose.yml up -d`.

See **[docs/self-hosting.md](./docs/self-hosting.md)** for the full guide:
environment variables, SMTP, S3/MinIO storage, brand domains, backups, and
upgrades.

## Local development

Requires Node 20+, pnpm 11+, and a Postgres reachable at `DATABASE_URL`.

```bash
pnpm install
cp .env.example .env          # point DATABASE_URL at your local Postgres
pnpm db:migrate               # apply migrations
pnpm db:seed                  # demo org, client, project, pages, tasks
pnpm dev                      # runs web + collab
```

The seed creates:

| Account            | Login                                  |
| ------------------ | -------------------------------------- |
| Owner (staff)      | `owner@example.com` / `password123`    |
| Staff, no projects | `outsider@example.com` / `password123` |
| Client guest       | `guest@example.com` / `guestpass1`     |

### Scripts

| Command                                       | What it does                          |
| --------------------------------------------- | ------------------------------------- |
| `pnpm dev`                                    | Run web + collab locally              |
| `pnpm dev:site` / `pnpm build:site`           | Landing page on :3100 / static export |
| `pnpm build`                                  | Build all apps/packages               |
| `pnpm typecheck`                              | TypeScript check across the workspace |
| `pnpm lint`                                   | ESLint across the workspace           |
| `pnpm format` / `pnpm format:check`           | Prettier write / check                |
| `pnpm test`                                   | Vitest (unit) across packages         |
| `pnpm test:e2e`                               | Playwright end-to-end suite           |
| `pnpm db:generate` / `db:migrate` / `db:seed` | Drizzle migrations + seed             |

### Running the e2e suite

```bash
pnpm exec playwright install chromium     # once
createdb radiona_e2e                      # or any throwaway database
DATABASE_URL=postgres://app:app@localhost:5432/radiona_e2e pnpm db:migrate
DATABASE_URL=postgres://app:app@localhost:5432/radiona_e2e pnpm db:seed
DATABASE_URL=postgres://app:app@localhost:5432/radiona_e2e pnpm test:e2e
```

Playwright boots the app itself unless you set `E2E_BASE_URL`.

## Contributing

See **[CONTRIBUTING.md](./CONTRIBUTING.md)**. In short: every change keeps
`pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` green; every new
`(role × resource × action)` combination gets a `canAccess` test case; schema
changes go through drizzle-kit (never hand-edit generated migrations).

## AGPL compliance

radiona is licensed **AGPL-3.0-only**. Practically, that means:

- You may run it, modify it, and use it commercially.
- **If you make it available over a network** (including to your own clients),
  you must offer users of that instance the **complete corresponding source** of
  your modified version, under the AGPL.
- Keep the `LICENSE` file and existing copyright notices intact, and state your
  changes.
- Any dependency you add must be license-compatible with AGPL-3.0 — check before
  adding.

The simplest way to comply is to publish your fork and link to it from your
instance. Nothing here is legal advice; read the [full license](./LICENSE).
