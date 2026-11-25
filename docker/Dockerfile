# syntax=docker/dockerfile:1.7
#
# Single multi-target Dockerfile for the whole monorepo. Build context is the
# repo root. Compose picks a service with `target: web` / `target: collab`.
#
# One file rather than two so the dependency install happens exactly once and
# both targets branch off it. BuildKit then builds the two leaves in parallel:
# `collab` does not wait for the Next.js build.
#
# The runtime images keep the full workspace install rather than Next's
# `standalone` output, because the web container also runs database migrations
# on start (`tsx src/migrate.ts` from @radiona/db). Correctness over image size.
#
# NOTE: runs as root. Dropping to an unprivileged user needs a slim image first —
# `chown -R` across the full workspace node_modules makes the build crawl. Do it
# together with a standalone-output image + a separate migration step.

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="/pnpm:$PATH"
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@11.9.0 --activate
WORKDIR /app

# ---- Manifests only ----
# Isolated from the source copy so the install layer below is invalidated by a
# package.json / lockfile change and by nothing else.
FROM base AS manifests
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY apps/collab/package.json apps/collab/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/shared/package.json packages/shared/package.json

# ---- Dependencies ----
# The store is a BuildKit cache mount, so a lockfile change re-links packages
# from local cache instead of re-downloading the whole tree.
FROM manifests AS deps
RUN --mount=type=cache,id=radiona-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile

# ---- Source ----
# node_modules is in .dockerignore, so this never clobbers the install above.
FROM deps AS source
COPY . .

# ---- Web build ----
# .next/cache is a cache mount: it speeds up rebuilds and is deliberately absent
# from the image (cache mounts are not committed), which `next start` is fine
# with — it only holds the incremental compiler and ISR caches.
#
# NEXT_PUBLIC_* is inlined into the client bundle at build time, and `.env` is
# excluded from the build context, so it has to arrive as a build arg. Without
# this the browser silently falls back to the hardcoded `ws://localhost:1234`
# and the editor never reaches a remote collab server.
FROM source AS build
ARG NEXT_PUBLIC_COLLAB_URL
ENV NEXT_PUBLIC_COLLAB_URL=$NEXT_PUBLIC_COLLAB_URL
RUN --mount=type=cache,id=radiona-next-cache,target=/app/apps/web/.next/cache \
    pnpm --filter @radiona/web build

# ---- Web runtime ----
FROM build AS web
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN mkdir -p /data/uploads
EXPOSE 3000
# Apply pending migrations, then start the server.
CMD ["sh", "-c", "pnpm --filter @radiona/db migrate && pnpm --filter @radiona/web start"]

# ---- Collab runtime ----
# Branches off `source`, not `build` — the Hocuspocus server runs from TypeScript
# via tsx and needs no Next.js output.
FROM source AS collab
ENV NODE_ENV=production
EXPOSE 1234
CMD ["pnpm", "--filter", "@radiona/collab", "start"]
