import { and, asc, desc, eq, inArray, isNotNull, isNull, max, sql } from 'drizzle-orm';
import { isUuid, type Visibility } from '@radiona/shared';
import { db } from '../client';
import {
  attachments,
  clients,
  comments,
  organizations,
  pageDocs,
  pages,
  projects,
} from '../schema';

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
  if (!isUuid(id)) return undefined;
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
  archived: boolean;
}

export async function getPageAuthContext(pageId: string): Promise<PageAuthContext | undefined> {
  if (!isUuid(pageId)) return undefined;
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
      archived: sql<boolean>`${pages.archivedAt} is not null`,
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
  icon?: string | null;
  content?: unknown;
  contentText?: string | null;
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
        icon: input.icon ?? null,
        content: input.content ?? null,
        contentText: input.contentText ?? null,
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
    .set({
      ...patch,
      // Leaving `public` ends publication, so going back can't silently re-expose an old link.
      ...(patch.visibility && patch.visibility !== 'public' ? { published: false } : {}),
      updatedAt: new Date(),
    })
    .where(eq(pages.id, id));
}

/** Archive a page and its live descendants together, stamped with one timestamp. */
export async function archivePage(id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const root = await tx.query.pages.findFirst({ where: eq(pages.id, id) });
    if (!root || root.archivedAt) return;
    const all = await tx
      .select({ id: pages.id, parentId: pages.parentId })
      .from(pages)
      .where(and(eq(pages.projectId, root.projectId), isNull(pages.archivedAt)));
    const ids = new Set([id]);
    for (let grew = true; grew;) {
      grew = false;
      for (const page of all) {
        if (page.parentId && ids.has(page.parentId) && !ids.has(page.id)) {
          ids.add(page.id);
          grew = true;
        }
      }
    }
    await tx
      .update(pages)
      .set({ archivedAt: new Date() })
      .where(inArray(pages.id, [...ids]));
  });
}

/** Restore a page plus whatever was archived with it. */
export async function restorePage(id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const page = await tx.query.pages.findFirst({ where: eq(pages.id, id) });
    if (!page?.archivedAt) return;
    await tx
      .update(pages)
      .set({ archivedAt: null })
      .where(and(eq(pages.projectId, page.projectId), eq(pages.archivedAt, page.archivedAt)));
    if (page.parentId) {
      const parent = await tx.query.pages.findFirst({ where: eq(pages.id, page.parentId) });
      if (!parent || parent.archivedAt) {
        await tx.update(pages).set({ parentId: null }).where(eq(pages.id, id));
      }
    }
  });
}

/**
 * Permanently remove an archived page, the pages nested under it, their
 * comments and their files. Live pages are never deleted this way: archive
 * first. Returns the stored files' keys so the caller can remove them too.
 */
export async function deleteArchivedPage(id: string): Promise<{ storageKeys: string[] } | null> {
  return db.transaction(async (tx) => {
    const root = await tx.query.pages.findFirst({ where: eq(pages.id, id) });
    if (!root?.archivedAt) return null;

    const all = await tx
      .select({ id: pages.id, parentId: pages.parentId, archivedAt: pages.archivedAt })
      .from(pages)
      .where(eq(pages.projectId, root.projectId));
    const ids = new Set([id]);
    for (let grew = true; grew;) {
      grew = false;
      for (const page of all) {
        if (page.parentId && ids.has(page.parentId) && !ids.has(page.id)) {
          ids.add(page.id);
          grew = true;
        }
      }
    }
    // A live page still under it moves to the top level rather than go with it.
    const live = all.filter((page) => ids.has(page.id) && !page.archivedAt).map((p) => p.id);
    if (live.length > 0) {
      await tx.update(pages).set({ parentId: null }).where(inArray(pages.id, live));
      for (const liveId of live) ids.delete(liveId);
    }
    const doomed = [...ids];

    const pageComments = await tx
      .select({ id: comments.id })
      .from(comments)
      .where(and(eq(comments.entityType, 'page'), inArray(comments.entityId, doomed)));
    const commentIds = pageComments.map((comment) => comment.id);
    const files = await tx
      .select({ key: attachments.storageKey })
      .from(attachments)
      .where(
        commentIds.length > 0
          ? sql`${inArray(attachments.pageId, doomed)} or ${inArray(attachments.commentId, commentIds)}`
          : inArray(attachments.pageId, doomed),
      );

    if (commentIds.length > 0) await tx.delete(comments).where(inArray(comments.id, commentIds));
    await tx.delete(pages).where(inArray(pages.id, doomed));
    return { storageKeys: files.map((file) => file.key) };
  });
}

export interface ArchivedPageItem extends PageTreeItem {
  archivedAt: Date | null;
}

export async function listArchivedPages(projectId: string): Promise<ArchivedPageItem[]> {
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
      archivedAt: pages.archivedAt,
    })
    .from(pages)
    .where(and(eq(pages.projectId, projectId), isNotNull(pages.archivedAt)))
    .orderBy(desc(pages.archivedAt));
}

/** Snapshots for every live page of a project (template capture). */
export async function listPageContents(
  projectId: string,
): Promise<Map<string, { content: unknown; contentText: string | null }>> {
  const rows = await db
    .select({ id: pages.id, content: pages.content, contentText: pages.contentText })
    .from(pages)
    .where(and(eq(pages.projectId, projectId), isNull(pages.archivedAt)));
  return new Map(rows.map((r) => [r.id, { content: r.content, contentText: r.contentText }]));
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
  /** Absent keeps the current password; null removes it. */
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
    if (!page || page.archivedAt) return null;
    const slug = page.publicSlug ?? publicSlugFrom(page.title, randomSuffix);
    await tx
      .update(pages)
      .set({
        visibility: 'public',
        published: true,
        publicSlug: slug,
        ...(input.passwordHash !== undefined ? { publicPasswordHash: input.passwordHash } : {}),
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
    // `public` is guest-readable on its own, so reverting to draft must drop it too.
    .set({ published: false, visibility: 'internal', updatedAt: new Date() })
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
    .where(and(eq(pages.publicSlug, slug), isNull(pages.archivedAt)))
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
