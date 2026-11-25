# Radiona — UI/UX audit & consolidation plan

_Phase 0 deliverable. Code-level audit (static): the dev server/screenshots are
gated in this environment, so findings are read from source, not pixels. Visual
verification happens per-step against the running app where feasible._

**Stack (confirmed):** Next.js 15 App Router · React 19 · Tailwind v3.4 ·
Ariakit · lucide-react · `clsx`+`tailwind-merge` (`cn`). No shadcn/ui.

## TL;DR — the codebase is not the mess the brief assumes

The brief presumes "no shared token system, no type hierarchy, hardcoded colors
everywhere." That is **largely already solved**: every colour routes through a
semantic HSL token in `globals.css` → `tailwind.config.ts` (`bg-surface`,
`text-ink-muted`, `border-line`, …). Hardcoded hex on screen surfaces: **zero**
(the only literals are `#555`/`#000` inside `lib/invoice-pdf.ts`, which is PDFKit
print output, not the UI — out of scope).

So the real work is **re-valuation + consolidation**, not greenfield. Because
everything already flows through semantic tokens, re-valuing two files
(`globals.css`, `tailwind.config.ts`) flips the entire app — all ~40 routes — to
the dark-first Notion palette at once. That is the highest-leverage move and it
is where we start.

## The five real problems

| #   | Problem                                                                                                                              | Evidence                                                                                                                                       | Fix (phase)                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | **Light-first, warm-neutral** ("workshop instrument"). Brief wants **dark-first Notion**.                                            | `:root` in `globals.css` is `--canvas:#FBFBFA`; dark is only an override.                                                                      | Re-value tokens; make dark the `:root` default (P2)                                                               |
| 2   | **Two typefaces** (Inter + Inter Tight via `font-display`). Brief wants **one UI face**.                                             | `layout.tsx` loads `Inter_Tight`; `font-display` used in 19 files.                                                                             | Collapse `font-display`→Inter at the font/theme layer (P2)                                                        |
| 3   | **Type scale is not tokenized** — expressed as arbitrary brackets.                                                                   | `text-[0.8125rem]`×28, `text-[0.6875rem]`×14, `text-[0.625rem]`×12, `text-[0.9375rem]`×2; letter-spacing `[0.08em]`×15, `[0.06em]`, `[0.1em]`. | Add named `fontSize` tokens (`text-title/h2/h3/body/ui/meta/label`); migrate per component (P2 tokens, P4+ usage) |
| 4   | **Visibility is a 4-segment gauge** (`▮▮▮▮ Public`) shown in rows, header, tree, portal. Brief calls this noisy; wants **one chip**. | `VisibilityGauge` renders 4 bars + label; used ~6 places incl. a share-controls pair.                                                          | Replace with a single tinted `VisibilityChip` (P4)                                                                |
| 5   | **Boxes/dashed borders** used decoratively. Brief: delete them.                                                                      | `EmptyState` has `border border-dashed`; `Card`/`Table`/`EmptyState` use `rounded-lg` (8px) where brief wants 6px for cards.                   | Debox empty states; card radius 6px (P4)                                                                          |

Note: the flagship editor page (`projects/[id]/pages/[pageId]/page.tsx`) is
**already** boxless, `max-w-[46rem]`, centered — the brief's "box around content /
350px dead space" reflects an older screenshot. It still needs: title→40px,
tokenized meta row, collapsed visibility chip, `overflow-wrap:anywhere`.

## Quantitative token findings

- **Hardcoded hex (screen):** 0. (PDF print: `#555`,`#000` in `invoice-pdf.ts`.)
- **rgb/rgba/hsl literals in TS/TSX:** 0.
- **Arbitrary `text-[…]` sizes:** 56 occurrences across 4 distinct values → collapse to 7 named steps.
- **Arbitrary letter-spacing `[…em]`:** ~20 across 3 values → fold into the `fontSize` tuples.
- **`dark:` variants:** 0 → flipping the default surface to dark is safe.
- **Radii in use:** `rounded`(6px)×29, `rounded-lg`(8px)×21, `rounded-full`×5 (avatars/dots — allowed), `rounded-sm`(4px)×2. Brief mandates exactly 4/6/8; `rounded-lg` on cards drifts to 8 where 6 is wanted.
- **Shadows:** one token already (`shadow-pop`, overlays only) — matches brief. ✅
- **Spacing:** Tailwind's 4px scale already covers `4·8·12·16·24·32·48`; near-zero arbitrary spacing. ✅

## Route map (40 routes)

**Staff app** `(app)/`: `dashboard`, `dashboard/tasks`, `dashboard/time`,
`dashboard/activity`, `clients`, `clients/[id]`, `projects/[id]` (+ `tasks`,
`time`, `files`, `members`, `activity`, `pages/[pageId]`), `invoices`,
`invoices/[id]`, `notifications`, `search`, `settings/templates`.
Shell: `AppShell` (global sidebar `w-56` + topbar) → project `layout` adds a
second sidebar `w-60`.

**Portal** `portal/`: `page`, `projects/[id]`, `pages/[pageId]` (client-guest,
`density-comfortable`).

**Public** `p/[slug]` · **Auth** `login`, `signup`, `forgot`, `reset/[token]`,
`invite/[token]` (`AuthShell`).

**Route handlers** (not styled): `api/*`, `healthz`, `invoices/[id]/pdf`.

## Component inventory & duplication

Shared primitives already exist in `components/ui/` (good): `Button` (4
variants × 3 sizes), `Field` (Input/Textarea/Select/Checkbox/Label), `Card`,
`Table`, `Badge`/`StatusDot`/`Mono`, `EmptyState`, `PageHeader`+`Crumb`,
`Skeleton`, `Menu`, `Dialog`, `VisibilityGauge`. Duplication is low.

Consolidation targets:

- **Nav row** — the identical `ROW` class (`flex items-center gap-2 rounded px-2
py-1.5 text-[0.8125rem]…`) is duplicated in `SidebarNav` **and**
  `ProjectSidebar`. Extract one `NavRow`.
- **VisibilityGauge / ClientVisibleGauge / the share `▮▮▮▮`+`🌐` pair** →
  collapse into one `VisibilityChip` + a share popover trigger.
- **Section label** (`text-[0.625rem] uppercase tracking-[0.1em]`) appears
  ad-hoc in both sidebars and `TH` → the `text-label` token.
- **Project-sidebar header** (`client / project / ● status`) duplicates what the
  breadcrumb should carry (brief's `test / test / ● Active` complaint) → move
  client+status into the breadcrumb row.

## Consolidation plan (order of work)

1. **P0 audit** — this file. ✅
2. **P2 tokens** — re-value `globals.css` to the dark-first Notion palette
   (three surfaces, white-alpha-equivalent borders/hover, indigo `#6366F1`
   accent kept runtime-overridable for white-label); make **dark the `:root`
   default**, light + system-light as overrides; collapse `font-display`→Inter
   (one face); add named `fontSize` + radius(4/6/8) tokens. Two files flip the
   whole app.
3. **P3 shell** — three-zone layout; extract `NavRow`; breadcrumb topbar carries
   client+status; sidebar collapse (`⌘\`, `⌘.`); responsive drawers.
4. **P4 primitives** — Button/Input/Chip/Menu/Modal/Toast/EmptyState(deboxed)/
   Skeleton on tokens; `VisibilityChip`; migrate `text-[…]`→named sizes.
5. **P5 editor** (flagship) — 40px title, meta row, one visibility chip,
   `overflow-wrap:anywhere`, comments rule.
6. **P6–9** — tasks, clients/projects, invoices/time/activity, dashboard.
7. **P10** — responsive + a11y + dead-CSS sweep.

### Constraints honored throughout

- **No business logic touched** — presentation only. The per-org white-label
  accent override (`organizations.primary_color`) and the light theme are
  features and are **preserved**, not removed.
- Tokens before components, components before pages.
- Delete over add. One accent; semantics only for status.
- Not a git repo in this environment, so per-step commits are recorded as
  section notes here rather than commits.

## Progress log

**P0 audit** — this file. ✅

**P2 tokens** — ✅ shipped, `pnpm typecheck` + `pnpm lint` green.

- `globals.css`: dark is now the `:root` default (Notion `#191919` base, `#202020`
  surface, `#252525` elevated; hairline borders ≈ white .07/.13; ink .90/.52/.34;
  accent `#6366F1`). Light + system-light are overrides; the per-org white-label
  accent override and the light theme are preserved.
- `tailwind.config.ts`: named `fontSize` scale `title/h2/h3/body/ui/meta/label`
  (size + line-height + weight + tracking baked in); `font-display` remapped to the
  single Inter stack.
- `layout.tsx`: dropped `Inter_Tight` — one UI face across all 19 former
  `font-display` sites. Radii already resolve to 4/6/8 via `--radius`; unchanged.

**P4 primitives (foundational slice)** — ✅

- `EmptyState` deboxed (dashed border removed), on tokens.
- `Button`, `Table` (+ header now hairline, not a shaded bar), `Badge`, `Mono`,
  `PageHeader`, both sidebar nav rows, `Comments` migrated off arbitrary
  `text-[…]` onto named tokens; nav active state = accent-subtle bg + primary
  label + accent icon (brief spec).

**P5 editor (flagship, started)** — ✅ title now `text-title` (40/700/-0.02em);
`overflow-wrap:anywhere` on title, editor body, and comment bodies.

### Remaining (not yet done)

- ~40 arbitrary `text-[…]` still in page files + `Card`/`Dialog`/`Field`/`Menu`/
  `FormDialog`/`VisibilityGauge`/`PageActions`/`UserMenu`/`TaskBoard`/`TaskTable`/
  `Attachments` — migrate per phase.
- `VisibilityChip` to replace the 4-segment gauge + the share `▮▮▮▮`/`🌐` pair.
- P3 shell: extract shared `NavRow`; breadcrumb topbar carries client+status;
  sidebar collapse (`⌘\`, `⌘.`); responsive drawers.
- Toasts, `⌘K` command palette, editor meta row + comments rule, skeletons,
  card radius 8→6, per-page passes (P6–P9), responsive + a11y sweep (P10).
