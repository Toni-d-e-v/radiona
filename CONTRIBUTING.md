# Contributing to radiona

Thanks for helping. This project is **AGPL-3.0-only**; by contributing you agree
your work is licensed under it.

## Setup

```bash
pnpm install
cp .env.example .env      # point DATABASE_URL at a local Postgres
pnpm db:migrate && pnpm db:seed
pnpm dev
```

## The bar for a change

Every PR must keep all of these green:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The Playwright suite (`pnpm test:e2e`) covers auth, the visibility ladder, and
portal isolation. Run it when you touch anything security-relevant.

## Non-negotiables

These come from `CLAUDE.md` and exist to keep the product safe:

1. **Security is server-side.** Every read and mutation calls `canAccess` from
   `packages/shared` before touching data. Hiding a UI control is never the
   authorization boundary. The collab server enforces the same checks.
2. **Never leak across the visibility ladder** (`private → internal → client →
public`). A client guest must never receive `internal`/`private` data, and a
   public route must never query siblings it shouldn't expose.
3. **No `any`, no unchecked casts.** TypeScript is strict — fix types properly.
4. **DB access only through `packages/db`.** Components never import Drizzle.
5. **Validate → authorize → mutate**, in that order: parse input with a zod
   schema from `packages/shared`, call `canAccess`, then write.

## Adding a permission rule

If you introduce a new `(role × resource × action)` combination, add a case to
the `canAccess` matrix in `packages/shared/src/access/canAccess.test.ts`. That
matrix is a release blocker — a failing cell blocks merge.

## Database changes

1. Edit the schema in `packages/db/src/schema`.
2. Generate a migration: `pnpm db:generate`.
3. **Never hand-edit generated migrations** and never run raw DDL outside this
   flow. (Custom SQL migrations — e.g. enabling an extension — are authored
   deliberately via `drizzle-kit generate --custom`.)
4. Confirm the diff is empty afterwards: `pnpm --filter @radiona/db exec drizzle-kit check`.

Conventions: `uuid` primary keys, `created_at`/`updated_at` on every table,
money as integer cents, timestamps in UTC, soft-delete via `archived_at` only
where the spec says so.

## Code conventions

- Prefer **Server Components + server actions**. Use `app/api/**` route handlers
  only for file upload/download, collab token minting, public endpoints, and
  webhooks.
- Keep files small and named for their responsibility; colocate tests.
- Sentence-case UI copy. No hardcoded colors — use the design tokens in
  `apps/web/src/app/globals.css` and `tailwind.config.ts`.

## Dependencies

Any dependency you add must be license-compatible with AGPL-3.0. Check before
adding, and prefer smaller, well-maintained packages.
