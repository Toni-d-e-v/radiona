import { and, asc, eq, isNull, max } from 'drizzle-orm';
import type { Visibility } from '@radiona/shared';
import { db } from '../client';
import { clients, organizations, pageDocs, pages, projects } from '../schema';

export type PageRow = typeof pages.$inferSelect;

export interface PageTreeItem {
  id: string;
  parentId: string | null;
  title: string;
  icon: string | null;
  visibility: Visibility;
  published: boolean;
  authorId: string | null;
  sortOrder: number;
  updatedAt: Date;
}

/** All non-archived pages of a project (unfiltered — caller applies canAccess). */
export async function listPagesForProject(projectId: string): Promise<PageTreeItem[]> {
  return db
    .select({
      id: pages.id,
      parentId: pages.parentId,
      title: pages.title,
      icon: pages.icon,
      visibility: pages.visibility,
      updatedAt: pages.updatedAt,
      published: pages.published,
      authorId: pages.createdBy,
      sortOrder: pages.sortOrder,
    })
    .from(pages)
    .where(and(eq(pages.projectId, projectId), isNull(pages.archivedAt)))
    .orderBy(asc(pages.sortOrder), asc(pages.createdAt));
}

export async function getPageById(id: string): Promise<PageRow | undefined> {
  return db.query.pages.findFirst({ where: eq(pages.id, id) });
}

/**
 * Everything the collab server (and page routes) need to authorize a page:
 * its project, the owning org, visibility, publish state, and author.
 */
export interface PageAuthContext {
  pageId: string;
  projectId: string;
  orgId: string;
  visibility: Visibility;
  published: boolean;
  authorId: string | null;
  publicExpiresAt: Date | null;
  publicPasswordHash: string | null;
  publicSlug: string | null;
}

export async function getPageAuthContext(pageId: string): Promise<PageAuthContext | undefined> {
  const [row] = await db
    .select({
      pageId: pages.id,
      projectId: pages.projectId,
      orgId: clients.orgId,
      visibility: pages.visibility,
      published: pages.published,
      authorId: pages.createdBy,
      publicExpiresAt: pages.publicExpiresAt,
      publicPasswordHash: pages.publicPasswordHash,
      publicSlug: pages.publicSlug,
    })
    .from(pages)
    .innerJoin(projects, eq(projects.id, pages.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(eq(pages.id, pageId))
    .limit(1);
  return row;
}

export interface CreatePageInput {
  projectId: string;
  title?: string;
  parentId?: string | null;
  visibility?: Visibility;
  createdBy: string;
}

export async function createPage(input: CreatePageInput): Promise<PageRow> {
  return db.transaction(async (tx) => {
    const [{ value: currentMax } = { value: null }] = await tx
      .select({ value: max(pages.sortOrder) })
      .from(pages)
      .where(
        and(
          eq(pages.projectId, input.projectId),
          input.parentId ? eq(pages.parentId, input.parentId) : isNull(pages.parentId),
        ),
      );

    const [row] = await tx
      .insert(pages)
      .values({
        projectId: input.projectId,
        title: input.title ?? 'Untitled',
        parentId: input.parentId ?? null,
        visibility: input.visibility ?? 'internal',
        sortOrder: (currentMax ?? 0) + 1,
        createdBy: input.createdBy,
      })
      .returning();
    if (!row) throw new Error('failed to create page');
    return row;
  });
}

export async function updatePageMeta(
  id: string,
  patch: {
    title?: string;
    icon?: string | null;
    visibility?: Visibility;
    parentId?: string | null;
    sortOrder?: number;
  },
): Promise<void> {
  await db
    .update(pages)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(pages.id, id));
}

export async function archivePage(id: string): Promise<void> {
  await db.update(pages).set({ archivedAt: new Date() }).where(eq(pages.id, id));
}

/** Swap a page's sort order with its adjacent sibling (same parent). */
export async function movePage(pageId: string, direction: 'up' | 'down'): Promise<void> {
  await db.transaction(async (tx) => {
    const page = await tx.query.pages.findFirst({ where: eq(pages.id, pageId) });
    if (!page) return;

    const siblings = await tx
      .select({ id: pages.id, sortOrder: pages.sortOrder })
      .from(pages)
      .where(
        and(
          eq(pages.projectId, page.projectId),
          page.parentId ? eq(pages.parentId, page.parentId) : isNull(pages.parentId),
          isNull(pages.archivedAt),
        ),
      )
      .orderBy(asc(pages.sortOrder), asc(pages.createdAt));

    const idx = siblings.findIndex((s) => s.id === pageId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;

    const a = siblings[idx]!;
    const b = siblings[swapIdx]!;
    await tx.update(pages).set({ sortOrder: b.sortOrder }).where(eq(pages.id, a.id));
    await tx.update(pages).set({ sortOrder: a.sortOrder }).where(eq(pages.id, b.id));
  });
}

/**
 * Drag-and-drop reorder: move `pageId` under `parentId`, positioned immediately
 * before `beforeId` (or last when `beforeId` is null). Sort orders of the target
 * sibling list are rewritten densely so repeated drags can't drift.
 *
 * A page may not become a descendant of itself — that would orphan the subtree.
 */
export async function reorderPage(
  pageId: string,
  parentId: string | null,
  beforeId: string | null,
): Promise<void> {
  await db.transaction(async (tx) => {
    const page = await tx.query.pages.findFirst({ where: eq(pages.id, pageId) });
    if (!page) return;

    const all = await tx
      .select({ id: pages.id, parentId: pages.parentId })
      .from(pages)
      .where(and(eq(pages.projectId, page.projectId), isNull(pages.archivedAt)));

    // Walk up from the requested parent; if we meet the dragged page, refuse.
    const parentOf = new Map(all.map((p) => [p.id, p.parentId]));
    for (let cursor = parentId; cursor; cursor = parentOf.get(cursor) ?? null) {
      if (cursor === pageId) return;
    }
    if (parentId && !parentOf.has(parentId)) return;

    const siblings = await tx
      .select({ id: pages.id })
      .from(pages)
      .where(
        and(
          eq(pages.projectId, page.projectId),
          parentId ? eq(pages.parentId, parentId) : isNull(pages.parentId),
          isNull(pages.archivedAt),
        ),
      )
      .orderBy(asc(pages.sortOrder), asc(pages.createdAt));

    const ordered = siblings.map((s) => s.id).filter((id) => id !== pageId);
    const at = beforeId ? ordered.indexOf(beforeId) : -1;
    ordered.splice(at < 0 ? ordered.length : at, 0, pageId);

    for (const [index, id] of ordered.entries()) {
      await tx
        .update(pages)
        .set({
          sortOrder: index + 1,
          ...(id === pageId ? { parentId, updatedAt: new Date() } : {}),
        })
        .where(eq(pages.id, id));
    }
  });
}

// --- publishing & public rendering -------------------------------------------

function publicSlugFrom(title: string, rand: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'page'}-${rand}`;
}

export interface PublishInput {
  passwordHash?: string | null;
  expiresAt?: Date | null;
}

/**
 * Publish a page: force `visibility = public`, mark published, ensure a stable
 * public slug, and set optional password/expiry. `randomSuffix` keeps slugs
 * unique without a lookup loop.
 */
export async function publishPage(
  pageId: string,
  randomSuffix: string,
  input: PublishInput,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const page = await tx.query.pages.findFirst({ where: eq(pages.id, pageId) });
    if (!page) return null;
    const slug = page.publicSlug ?? publicSlugFrom(page.title, randomSuffix);
    await tx
      .update(pages)
      .set({
        visibility: 'public',
        published: true,
        publicSlug: slug,
        publicPasswordHash: input.passwordHash ?? null,
        publicExpiresAt: input.expiresAt ?? null,
        updatedAt: new Date(),
      })
      .where(eq(pages.id, pageId));
    return slug;
  });
}

export async function unpublishPage(pageId: string): Promise<void> {
  await db
    .update(pages)
    .set({ published: false, updatedAt: new Date() })
    .where(eq(pages.id, pageId));
}

export interface PublicPage {
  id: string;
  title: string;
  content: unknown;
  contentText: string | null;
  visibility: Visibility;
  published: boolean;
  publicPasswordHash: string | null;
  publicExpiresAt: Date | null;
  orgId: string;
  orgName: string;
  brandDomain: string | null;
  primaryColor: string | null;
}

/** Fetch a page by its public slug, with the org branding for white-label render. */
export async function getPublicPageBySlug(slug: string): Promise<PublicPage | undefined> {
  const [row] = await db
    .select({
      id: pages.id,
      title: pages.title,
      content: pages.content,
      contentText: pages.contentText,
      visibility: pages.visibility,
      published: pages.published,
      publicPasswordHash: pages.publicPasswordHash,
      publicExpiresAt: pages.publicExpiresAt,
      orgId: organizations.id,
      orgName: organizations.name,
      brandDomain: organizations.brandDomain,
      primaryColor: organizations.primaryColor,
    })
    .from(pages)
    .innerJoin(projects, eq(projects.id, pages.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .innerJoin(organizations, eq(organizations.id, clients.orgId))
    .where(eq(pages.publicSlug, slug))
    .limit(1);
  return row;
}

// --- Yjs persistence + derived snapshot (written by the collab server) -------

export async function getPageDocState(pageId: string): Promise<Buffer | null> {
  const row = await db.query.pageDocs.findFirst({ where: eq(pageDocs.pageId, pageId) });
  return row?.state ?? null;
}

export async function savePageDocState(pageId: string, state: Buffer): Promise<void> {
  await db
    .insert(pageDocs)
    .values({ pageId, state, updatedAt: new Date() })
    .onConflictDoUpdate({ target: pageDocs.pageId, set: { state, updatedAt: new Date() } });
}

export async function savePageSnapshot(
  pageId: string,
  content: unknown,
  contentText: string,
): Promise<void> {
  await db
    .update(pages)
    .set({ content, contentText, updatedAt: new Date() })
    .where(eq(pages.id, pageId));
}
