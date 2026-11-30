# CLAUDE.md

Guidance for Claude Code working in this repository. Read `build-plan.md` for
the full specification and phase order. This file is the standing set of rules
to follow on every task.

## What this project is

A self-hosted, AGPL-3.0 client workspace for agencies: clients → projects →
pages (real-time block editor), tasks, client portal, comments, files, search,
time tracking, and invoicing. Single-tenant, one `docker-compose up` to run.

## Golden rules

1. **Follow the phases in `build-plan.md` in order.** Do not start a phase until
   the previous phase's acceptance criteria pass and typecheck/lint/tests are
   green. If asked to jump ahead, flag the missing prerequisites first.
2. **Security is server-side.** Every read and mutation calls `canAccess` from
   `packages/shared` before touching data. Hiding a UI control is never the
   authorization boundary. The collab server enforces the same checks.
3. **Never leak across the visibility ladder.** `private → internal → client →
   public`. A client guest must never receive `internal`/`private` data, and a
   public route must never query siblings it shouldn't expose.
4. **No `any`, no unchecked casts.** TypeScript is strict. Fix types properly.

## Stack (do not substitute without asking)

TypeScript · Next.js App Router · Tailwind · BlockNote over Yjs · Hocuspocus
(collab server) · PostgreSQL 16 · Drizzle ORM + drizzle-kit · Auth.js
(credentials) · Nodemailer/SMTP · storage abstraction (local | S3/MinIO) ·
pnpm workspaces · Vitest + Playwright · Docker.

## Repo layout

- `apps/web` — Next.js UI, server actions, route handlers.
- `apps/collab` — Hocuspocus Yjs websocket server.
- `apps/site` — public landing page; static export, no DB or auth.
- `packages/db` — Drizzle schema, client, migrations, seed. **All DB access
  lives behind this package's query layer.**
- `packages/shared` — zod schemas, permission logic (`canAccess`), shared
  types/constants. Imported by both apps so rules stay identical.
- `docker/` — Dockerfiles + compose.

## Coding conventions

- Prefer **Server Components + server actions** for data + mutations. Use
  `app/api/**` route handlers only for: file upload/download, collab token
  minting, public page/asset endpoints, and webhooks.
- Components never import Drizzle directly — go through `packages/db`.
- Validate every input with a zod schema from `packages/shared`, then call
  `canAccess`, then mutate. In that order.
- IDs are `uuid`. Money is integer cents. Times are UTC timestamps.
- Keep files small and named for their responsibility. Colocate tests.
- Sentence-case UI copy. No hardcoded colors — use the design tokens.

## Database conventions

- Change schema in `packages/db/schema`, then generate a migration with
  drizzle-kit. **Never hand-edit generated migrations.** Never write raw
  `ALTER TABLE` outside the migration flow.
- Every table: `id` uuid PK, `created_at`, `updated_at`. Soft-delete via
  `archived_at` only where the spec says so.
- Maintain FTS indexes for search; update `content_text` on page save.
- After schema work, `drizzle-kit` diff must be empty (schema == migrations).

## Real-time conventions

- The web app mints a short-lived signed collab token only after verifying page
  **write** access. The collab server re-verifies on `onAuthenticate`.
- On document store: persist Yjs binary to `page_docs.state` **and** derive the
  BlockNote snapshot + plaintext into `pages.content` / `pages.content_text`.
- Public rendering reads only the derived snapshot, never the live Yjs room.

## Permissions — enforce every time

- Org roles: `owner` (all + settings), `admin` (all projects/clients + invites,
  no org deletion or SMTP secrets), `member` (only their projects).
- Client users reach data only via `project_members.role = client_guest`, and
  only `client`/`public` pages + `client_visible` tasks + permitted comments.
- Route all checks through `canAccess(user, resource, action)`. Add a Vitest
  case for any new `(role × resource × action)` combination you introduce.

## Testing expectations

- Ship tests with each phase; do not defer them.
- The `canAccess` matrix and the Playwright permission/portal-isolation suites
  are release blockers — a failing cell blocks merge.
- Add an e2e test whenever you add a user-facing flow.

## Commands (define in package scripts, keep this list current)

- `pnpm dev` — run web + collab + db locally.
- `pnpm dev:site` / `pnpm build:site` — landing page (:3100) / static export to `apps/site/out`.
- `pnpm build` — build all apps.
- `pnpm typecheck` / `pnpm lint` / `pnpm format`.
- `pnpm db:generate` / `pnpm db:migrate` / `pnpm db:seed`.
- `pnpm test` (Vitest) / `pnpm test:e2e` (Playwright).
- `docker compose up` — full self-host stack.

## Licensing

The project is **AGPL-3.0-only**. Keep the `LICENSE` file and per-file headers
where used. Any dependency added must be license-compatible with AGPL — check
before adding. Do not introduce code under incompatible licenses.

## When unsure

If a task is ambiguous, under-specified, or seems to conflict with the spec or
these rules, stop and ask rather than guessing. Prefer the smallest change that
satisfies the current phase's acceptance criteria.
