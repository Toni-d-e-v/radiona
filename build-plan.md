# Agency Workspace — Build Plan

A self-hosted, open-source client workspace for agencies. Think "Notion for
agencies" with clients, per-client projects, a real block editor, real-time
collaboration, tasks, a client-facing portal, and time tracking + invoicing —
all shippable by any agency with a single `docker-compose up`.

This document is the complete specification and the phased build order. It is
written to be executed top-to-bottom by Claude Code. Phases are *build order*,
not feature cuts — every feature listed here is in scope.

---

## 1. Product summary

A single-tenant, self-hosted application. Each agency runs its own instance.
Inside an instance:

- The **agency** (organization) has staff users and a set of **clients**.
- Each **client** has one or more **projects**.
- Each **project** contains **pages** (block-editor docs with a visibility
  ladder), **tasks** (table + board), **comments**, **attachments**, **time
  entries**, and **members** (staff and client guests).
- **Public pages** render without authentication under a shareable link, and
  can be served under the agency's own domain (white-label).
- **Client guests** get a scoped portal: only their projects, only the pages
  and tasks marked client-visible.
- Staff track time and generate **invoices** from billable entries.

License: **AGPL-3.0-only**. A hosted/closed derivative must publish its source.

---

## 2. Tech stack (definitive)

| Concern | Choice |
|---|---|
| Language | TypeScript (strict) everywhere |
| Web app | Next.js (App Router), React Server Components |
| Styling | Tailwind CSS + a small design-token layer |
| Editor | BlockNote (React) over Yjs for real-time |
| Real-time server | Hocuspocus (Yjs backend) as a separate Node service |
| Database | PostgreSQL 16 |
| ORM / migrations | Drizzle ORM + drizzle-kit |
| Auth | Auth.js (credentials provider) + Drizzle adapter |
| File storage | Abstraction: local volume (default) or S3/MinIO |
| Email | Nodemailer over agency-provided SMTP |
| PDF (invoices) | Server-side render to PDF (Playwright or a PDF lib) |
| Search | Postgres full-text search (`tsvector`) |
| Package manager | pnpm workspaces (monorepo) |
| Runtime container | Docker + docker-compose |
| Tests | Vitest (unit) + Playwright (e2e) |

No microservices beyond the collab server. The web app is a monolith. The
collab server exists only because Yjs collaboration needs a stateful websocket
process.

---

## 3. Repository layout (monorepo)

```
/
├─ apps/
│  ├─ web/                 # Next.js app (UI + API route handlers + server actions)
│  └─ collab/              # Hocuspocus websocket server for Yjs
├─ packages/
│  ├─ db/                  # Drizzle schema, client, migrations, seed
│  └─ shared/             # permission logic, zod schemas, shared types, constants
├─ docker/
│  ├─ web.Dockerfile
│  ├─ collab.Dockerfile
│  └─ docker-compose.yml
├─ LICENSE                 # AGPL-3.0
├─ README.md
├─ CLAUDE.md               # conventions for Claude Code (separate file)
├─ .env.example
├─ pnpm-workspace.yaml
└─ package.json
```

`packages/db` and `packages/shared` are imported by both `apps/web` and
`apps/collab`. Permission checks live in `packages/shared` so the web app and
the collab server enforce identical rules.

---

## 4. Data model

All tables use `uuid` primary keys (default `gen_random_uuid()`), `created_at`
and `updated_at` timestamps (UTC), and soft-delete via an `archived_at`
timestamp only where noted. Foreign keys cascade on delete unless stated.

### Enums

- `user_kind`: `staff | client`
- `org_role`: `owner | admin | member` (staff only; clients have `null`)
- `member_role`: `lead | member | client_guest`
- `project_status`: `active | on_hold | completed | archived`
- `page_visibility`: `private | internal | client | public`
- `task_status`: `todo | in_progress | blocked | done`
- `task_priority`: `low | medium | high | urgent`
- `comment_entity`: `page | task`
- `invoice_status`: `draft | sent | paid | void`
- `notification_type`: `mention | assignment | comment | invite | invoice | system`

### Tables

**organizations** — one row (the agency). Modeled as a table for branding + future multi-workspace.
`id, name, brand_domain (nullable), logo_url, primary_color, created_at, updated_at`

**org_settings** — SMTP + storage + feature toggles (single row keyed to org).
`org_id (FK), smtp_host, smtp_port, smtp_user, smtp_pass (encrypted), smtp_from, updated_at`

**users**
`id, org_id (FK), email (unique, citext), password_hash (nullable for invited-not-yet-set), name, avatar_url, kind (user_kind), org_role (org_role, nullable), last_login_at, created_at, updated_at`

**clients**
`id, org_id (FK), name, logo_url, contact_name, contact_email, notes, archived_at, created_at, updated_at`

**projects**
`id, client_id (FK), name, slug (unique per client), description, status (project_status), cover_image_url, created_by (FK users), created_at, updated_at`

**project_members**
`id, project_id (FK), user_id (FK), role (member_role), created_at` — unique `(project_id, user_id)`

**pages**
`id, project_id (FK), parent_id (FK pages, nullable, self-reference for nesting), title, icon, content (jsonb — BlockNote block array snapshot), content_text (text — plaintext for search, generated on save), visibility (page_visibility), public_slug (unique, nullable), public_password_hash (nullable), public_expires_at (nullable), published (boolean default false), sort_order (int), created_by (FK users), archived_at, created_at, updated_at`

**page_docs** — Yjs binary persistence, separate from the render snapshot.
`page_id (PK, FK pages), state (bytea — Yjs document), updated_at`

**tasks**
`id, project_id (FK), title, description (text), status (task_status), priority (task_priority), assignee_id (FK users, nullable), due_date (date, nullable), client_visible (boolean default false), sort_order (int), created_by (FK users), created_at, updated_at`

**comments** — polymorphic, threaded.
`id, project_id (FK — denormalized for access checks), entity_type (comment_entity), entity_id (uuid), parent_comment_id (FK comments, nullable), author_id (FK users), body (text), created_at, updated_at`

**attachments**
`id, project_id (FK), uploader_id (FK users), storage_key, filename, mime_type, size_bytes, created_at`

**invitations**
`id, org_id (FK), project_id (FK, nullable), email (citext), member_role (member_role, nullable), org_role (org_role, nullable), token (unique), invited_by (FK users), expires_at, accepted_at (nullable), created_at`

**project_templates**
`id, org_id (FK), name, description, structure (jsonb — blueprint of pages + tasks), created_by (FK users), created_at`

**activity_log**
`id, org_id (FK), project_id (FK, nullable), actor_id (FK users, nullable), action (text), entity_type (text), entity_id (uuid, nullable), metadata (jsonb), created_at`

**notifications**
`id, user_id (FK), type (notification_type), title, body, link, read_at (nullable), created_at`

**time_entries**
`id, project_id (FK), task_id (FK tasks, nullable), user_id (FK users), description, minutes (int), started_at, ended_at (nullable — null = running timer), billable (boolean default true), rate_cents (int, nullable), invoiced (boolean default false), created_at, updated_at`

**invoices**
`id, org_id (FK), client_id (FK), project_id (FK, nullable), number (text, unique per org), status (invoice_status), currency (text), issue_date, due_date, subtotal_cents, tax_cents, total_cents, notes, created_at, updated_at`

**invoice_line_items**
`id, invoice_id (FK), description, quantity (numeric), unit_amount_cents, amount_cents, source_time_entry_ids (jsonb array, nullable)`

**Auth.js tables** — `sessions`, `accounts`, `verification_tokens` per the
Drizzle adapter schema.

The ERD relationships to preserve: organization → clients → projects → (pages,
tasks, comments, attachments, time_entries); projects ↔ users via
project_members; pages self-nest via parent_id; comments are polymorphic over
pages and tasks; invoices roll up time_entries.

---

## 5. Permission & visibility model

Two layers of authorization. Both are enforced **server-side on every request**
and duplicated in the collab server. The UI hiding a control is never the
security boundary.

### Org role (staff)

| Role | Capability |
|---|---|
| `owner` | Everything, including org settings, billing, deleting the org, all projects |
| `admin` | All projects, all clients, invites; not org deletion / SMTP secrets |
| `member` | Only projects they are a `project_members` row of |

Client users (`kind = client`) have no org role. They reach data **only**
through `project_members` rows with `role = client_guest`.

### Page visibility ladder

For a page in a given project, who can read it:

| Visibility | Owner/Admin | Staff member of project | Client guest of project | Unauthenticated |
|---|---|---|---|---|
| `private` | yes (+ author) | author only | no | no |
| `internal` | yes | yes | no | no |
| `client` | yes | yes | yes | no |
| `public` | yes | yes | yes | yes, if `published` + link valid |

Write access to a page: owner/admin and any staff project member. Client guests
never write pages (they may comment where allowed). `private` pages are
writable only by the author + owner/admin.

### Tasks & client guests

Client guests see tasks only where `client_visible = true`, read-oriented, and
may comment on them. Staff see all tasks in their projects.

### Comments

A comment is readable/writable by anyone who can read its parent entity at the
relevant visibility level. Client guests may comment on `client`/`public` pages
and `client_visible` tasks.

### Public pages

Served at `/[public route]` with **no session**. Gate: `published = true`,
`visibility = public`, `public_expires_at` in the future (or null), and — if
`public_password_hash` is set — a validated password cookie. The render uses
the `content` snapshot only; it must never query private sibling data.

Implement a single `canAccess(user, resource, action)` helper in
`packages/shared` and route every check through it. Ship a Vitest matrix that
asserts every `(role × visibility × action)` cell.

---

## 6. Real-time architecture

BlockNote documents are Yjs documents. Collaboration flows through a dedicated
Hocuspocus server (`apps/collab`).

1. The web app mints a **short-lived collab token** (signed with
   `COLLAB_SECRET`) after verifying the user may edit that page. The token
   carries `pageId`, `userId`, and expiry.
2. The client connects to the collab server with that token and the page's
   Yjs room name (`page:{pageId}`).
3. Hocuspocus `onAuthenticate` verifies the token signature + expiry and
   re-checks page write access against the DB via `packages/shared`.
4. `onLoadDocument` hydrates the Yjs doc from `page_docs.state`.
5. On debounced change, `onStoreDocument` persists the Yjs binary to
   `page_docs.state` **and** derives the BlockNote block array + plaintext,
   writing them to `pages.content` and `pages.content_text` (drives public
   render + search). Awareness carries cursors/presence.

The collab server shares `packages/db` and `packages/shared`, so it enforces
the same permission logic as the web app. It runs as its own compose service on
its own port; the web app proxies/points the client to it via
`NEXT_PUBLIC_COLLAB_URL`.

---

## 7. Feature specifications

Each subsection lists behavior and the primary routes/surfaces. Route paths are
indicative for the App Router.

### 7.1 Auth & onboarding
- First-run: the initial signup creates the organization and the first user as
  `owner`. Subsequent self-signup is disabled; users join via invitation.
- Email/password auth (Auth.js credentials), sessions, logout.
- Password reset via emailed token. Invited users set their password on accept.
- Routes: `/signup` (first-run only), `/login`, `/forgot`, `/reset/[token]`,
  `/invite/[token]`.

### 7.2 Org settings & white-label
- Owner/admin edit org name, logo, primary color, and `brand_domain`.
- Owner edits SMTP + storage config (secrets encrypted at rest).
- Public pages render under `brand_domain` when configured (host-based routing).
- Routes: `/settings/organization`, `/settings/branding`, `/settings/smtp`.

### 7.3 Clients & projects
- CRUD clients (owner/admin). Archive rather than hard-delete by default.
- CRUD projects under a client; status lifecycle; cover image.
- Routes: `/clients`, `/clients/[id]`, `/projects/[id]`.

### 7.4 Members & roles
- Add existing users or invite by email to a project with a `member_role`.
- Staff-level org roles managed under org settings (owner/admin only).
- Routes: `/projects/[id]/members`, `/settings/members`.

### 7.5 Pages & block editor
- BlockNote editor with slash commands, nesting via `parent_id`, drag-to-reorder
  page tree, icons, per-page visibility control.
- Real-time multi-user editing (section 6), presence cursors, autosave.
- Routes: `/projects/[id]/pages`, `/projects/[id]/pages/[pageId]`.

### 7.6 Public pages & sharing
- Publish toggle generates `public_slug`. Optional password + expiry.
- Unauthenticated SSR render from `content` snapshot; SEO meta + Open Graph.
- Served under `brand_domain` when set, else the app's `PUBLIC_BASE_URL`.
- Routes: `/p/[slug]` (public), share dialog inside the page editor.

### 7.7 Tasks
- Per-project **table** and **board** (drag-and-drop status columns).
- Fields: title, description, status, priority, assignee, due date,
  `client_visible`.
- **Global task table** on the dashboard: every task across projects the user
  can access, with filters (assignee, status, due, project) and sorting.
- Routes: `/projects/[id]/tasks`, `/dashboard/tasks`.

### 7.8 Client portal
- When a `client_guest` logs in, they land in a scoped portal: only their
  projects, `client`/`public` pages, `client_visible` tasks, and permitted
  comments. No agency-wide navigation, no internal pages, no other clients.
- Routes: `/portal`, `/portal/projects/[id]`.

### 7.9 Comments
- Threaded comments on pages and tasks. `@`-mentions create notifications.
- Access follows the parent entity's visibility.

### 7.10 Attachments & files
- Upload to storage abstraction (local volume or S3/MinIO by env). Attach to
  pages/tasks/comments. Signed URLs for private access; public pages may embed
  public assets.

### 7.11 Search
- Postgres full-text over `pages.content_text`, `tasks.title/description`,
  `comments.body`, scoped to the user's accessible projects. Global search bar.

### 7.12 Activity & notifications
- `activity_log` records create/update/delete/assign/comment/publish events per
  project. Project activity feed + org-wide feed for owner/admin.
- In-app notifications + email (SMTP) for mentions, assignments, invites,
  invoices.

### 7.13 Project templates
- Save a project's structure (pages tree + task set) as a template.
- Create a new project from a template, cloning pages and tasks.
- Routes: `/settings/templates`, template picker in project creation.

### 7.14 Time tracking & invoicing
- Time entries: live timer (start/stop → `ended_at`) and manual entry, attached
  to a project and optionally a task; billable flag + rate.
- Reports: time per project/user/client over a date range.
- Invoices: create from selected billable, uninvoiced time entries (auto line
  items) or manual lines; tax; statuses (`draft → sent → paid`/`void`);
  PDF export; unique per-org invoice numbering.
- Routes: `/projects/[id]/time`, `/dashboard/time`, `/invoices`,
  `/invoices/[id]`.

### 7.15 Agency dashboard
- Landing for staff: project overview cards, global task table, recent activity,
  quick member assignment, time/billing summary.
- Routes: `/dashboard`.

---

## 8. API & code conventions

- Prefer React Server Components + server actions for mutations; use route
  handlers (`app/api/**`) only for webhooks, file upload/download, collab token
  minting, and public endpoints.
- All data access goes through a `packages/db` query layer; components never
  import Drizzle directly.
- Every mutation validates input with a zod schema from `packages/shared` and
  calls `canAccess` before touching data.
- Return typed results; no `any`. Errors are typed and mapped to HTTP/UI states.

---

## 9. Environment variables (`.env.example`)

```
# Core
APP_URL=http://localhost:3000
PUBLIC_BASE_URL=http://localhost:3000
DATABASE_URL=postgres://app:app@postgres:5432/app
AUTH_SECRET=change-me
AUTH_URL=http://localhost:3000

# Real-time
COLLAB_PORT=1234
NEXT_PUBLIC_COLLAB_URL=ws://localhost:1234
COLLAB_SECRET=change-me

# Storage: local | s3
STORAGE_DRIVER=local
LOCAL_STORAGE_PATH=/data/uploads
S3_ENDPOINT=
S3_REGION=
S3_BUCKET=
S3_ACCESS_KEY=
S3_SECRET_KEY=

# Email (agency-provided SMTP)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=

# Encryption for stored secrets
ENCRYPTION_KEY=change-me-32-bytes
```

---

## 10. Deployment

`docker/docker-compose.yml` services:

- **postgres** — Postgres 16 with a named volume.
- **web** — the Next.js app (built from `docker/web.Dockerfile`), depends on
  postgres, runs migrations on start.
- **collab** — the Hocuspocus server (`docker/collab.Dockerfile`), depends on
  postgres.
- **minio** *(optional, profile-gated)* — S3-compatible storage for agencies
  that want object storage instead of a local volume.

Target experience: copy `.env.example` to `.env`, set secrets, run
`docker compose up -d`, open the app, complete first-run owner signup. A single
`make setup` / `pnpm setup` convenience script wires env + first migration.

---

## 11. Build phases (execution order)

Each phase has a definition of done. Do not advance until the acceptance
criteria pass and typecheck/lint/tests are green.

### Phase 0 — Scaffolding & infra
Monorepo (pnpm workspaces), `apps/web` (Next.js + Tailwind + design tokens),
`apps/collab` stub, `packages/db`, `packages/shared`, Drizzle configured,
`docker-compose` with postgres, lint/format/typecheck, CI, **AGPL LICENSE**,
README, `.env.example`.
**Done:** `docker compose up` boots web + postgres; a `/healthz` route returns
ok; empty migration runs.

### Phase 1 — Data model & migrations
Full Drizzle schema (section 4), all enums, relations, indexes (incl. FTS
indexes), initial migration, seed script (org + owner + demo client/project/
pages/tasks).
**Done:** migrations apply cleanly; seed populates; `drizzle-kit` diff is empty.

### Phase 2 — Auth & permissions foundation
Auth.js credentials + Drizzle adapter, first-run owner signup, login/logout,
password reset, invitations (accept + set password), `users.kind`/`org_role`,
the `canAccess` helper in `packages/shared` with its full Vitest matrix.
**Done:** owner can register, invite a user, that user accepts and logs in,
reset works; permission matrix tests pass.

### Phase 3 — Clients, projects, memberships, dashboard shell
CRUD for clients and projects, project members with roles, agency dashboard
shell listing clients/projects.
**Done:** owner creates client → project, adds a member with a role, dashboard
lists them; a `member`-role staff user sees only their projects.

### Phase 4 — Pages & real-time editor
BlockNote integration, page tree + nesting, page CRUD, visibility control,
`apps/collab` Hocuspocus server with token auth + Yjs persistence + snapshot/
plaintext derivation, presence, autosave.
**Done:** two browser sessions edit the same page live with cursors; edits
persist across reload; visibility gates read/write correctly.

### Phase 5 — Public pages & sharing
Publish flow, `public_slug`, unauthenticated SSR render from snapshot, optional
password + expiry, white-label host routing, SEO/OG meta.
**Done:** a published page opens with no session at its link; password + expiry
enforced; renders under `brand_domain` when set.

### Phase 6 — Tasks
Per-project table + drag-and-drop board, all task fields incl. `client_visible`,
global cross-project task table with filters/sort on the dashboard.
**Done:** task CRUD, board drag updates status, global table shows only
accessible projects' tasks with working filters.

### Phase 7 — Client portal
Scoped portal for `client_guest` users: their projects, `client`/`public`
pages, `client_visible` tasks, permitted comments; no internal surfaces.
**Done:** a client-guest login sees only permitted content and cannot reach
internal pages/tasks/other clients by URL.

### Phase 8 — Comments, files, search, activity, notifications
Threaded comments (pages + tasks) with `@`-mentions, attachment upload/download
via storage abstraction (local + MinIO), Postgres FTS global search, activity
log + feeds, in-app + SMTP email notifications.
**Done:** each subsystem works end-to-end; search returns only accessible
results; a mention emails + notifies the mentioned user.

### Phase 9 — Project templates
Save project structure as a template; create a project from a template cloning
pages + tasks.
**Done:** creating from a template reproduces the page tree and task set.

### Phase 10 — Time tracking & invoicing
Timer + manual time entries, billable/rate, time reports, invoice creation from
billable entries + manual lines, tax, statuses, unique numbering, PDF export.
**Done:** track time on a task, generate an invoice from those entries, mark
sent/paid, export a PDF.

### Phase 11 — Hardening & docs
Full permission e2e suite (Playwright), rate limiting on auth + public routes,
audit-log coverage review, production Docker build, self-host + contributor
docs, `AGPL` compliance notes in README.
**Done:** e2e permission tests pass; production compose builds and runs;
self-host guide is complete.

### Phase 12 — API tokens & machine access
Personal API tokens (staff only, hashed, read or read-write, optional expiry,
revocable) under Settings → Account. `/api/v1` REST over a shared service layer
(`apps/web/src/server/services`): clients, projects, pages as markdown, tasks,
search. A token acts as its user through the same `canAccess` checks. Page
writes go through the collab server's live room (`POST /internal/pages/:id/replace`,
a one-minute token signed with `COLLAB_SECRET` and bound to the body), so open
editors update and Yjs stays the source of truth.
**Done:** a token creates a page from markdown; replacing its content shows up in
an editor that has it open; read-only and revoked tokens are refused; a member's
token sees only their projects (`e2e/api.spec.ts`).

### Phase 13 — GitHub repositories & code in documents
Owner stores a GitHub token (encrypted, `orgSecrets`); projects link repos. A
`codeRef` block pins a file excerpt at a commit; a `#` inline `repoRef` tags a
file, commit, PR or issue. A push webhook (or "Sync now") mirrors the repo's
`docs/` markdown into internal pages through the Phase 12 write path.
**Done:** link a repo, insert a code excerpt, push to `docs/` and see the page
update; guests never see repo settings.

### Phase 14 — Invoice and time report blocks
`invoiceEmbed` and `timeReport` blocks store only ids and settings. Data is
filled in per viewer at render time: full for staff with billing/time access,
non-draft own-project invoices and hour totals for guests on client pages,
nothing on public links.
**Done:** both blocks render in the editor, the portal shows what the guest may
see, and a public link shows a placeholder.

### Phase 15 — MCP server
`/api/mcp` (Streamable HTTP, bearer API token) exposes the Phase 12–14 services
as tools, so AI assistants can read and write the workspace under the token
user's permissions. Read-only tokens get read tools only.
**Done:** `claude mcp add` against an instance lists projects and edits a page.

---

## 12. Testing strategy

- **Unit (Vitest):** `canAccess` matrix, Yjs↔snapshot serialization, invoice
  math, template cloning, search scoping.
- **E2E (Playwright):** auth + invites, visibility ladder across roles,
  real-time co-editing, public page gating (password/expiry), client portal
  isolation, invoice generation.
- Every phase ships its tests before advancing. The permission matrix is the
  single most important test surface — treat a failing cell as a release
  blocker.

---

## 13. Explicit non-goals (for now)

Native mobile apps, third-party OAuth login providers, payment collection /
Stripe checkout for invoices (invoices are documents, not a payment gateway),
multi-workspace hosting on one instance, and public marketplace/plugins. The
schema leaves room for these but they are out of scope for this build.
