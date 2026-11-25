import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { canAccess, MATCH_END, MATCH_START, type Actor, type MemberRole } from '@radiona/shared';
import { db } from '../client';
import { clients, comments, pages, projectMembers, projects, tasks } from '../schema';

export interface SearchResult {
  type: 'page' | 'task' | 'comment';
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  snippet: string;
  link: string;
}

/** Fetch generously, filter by permission, then cap — so hidden hits can't crowd out visible ones. */
const CANDIDATES = 300;
const MAX_PER_TYPE = 30;

function isOwnerAdmin(actor: Actor): boolean {
  return actor.orgRole === 'owner' || actor.orgRole === 'admin';
}

/**
 * Full-text search across pages, tasks, and comments — scoped to the projects
 * the actor can access, then post-filtered through canAccess so per-resource
 * visibility (private/internal pages, client-visible tasks) is never leaked.
 */
export async function searchAccessible(actor: Actor, query: string): Promise<SearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  // 1) Accessible projects + this actor's membership per project.
  const accessible = isOwnerAdmin(actor)
    ? await db
        .select({ id: projects.id, name: projects.name })
        .from(projects)
        .innerJoin(clients, eq(clients.id, projects.clientId))
        .where(and(eq(clients.orgId, actor.orgId), isNull(clients.archivedAt)))
    : await db
        .select({ id: projects.id, name: projects.name })
        .from(projects)
        .innerJoin(clients, eq(clients.id, projects.clientId))
        .innerJoin(
          projectMembers,
          and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, actor.id)),
        )
        .where(and(eq(clients.orgId, actor.orgId), isNull(clients.archivedAt)));

  const projectIds = accessible.map((p) => p.id);
  if (projectIds.length === 0) return [];
  const projectName = new Map(accessible.map((p) => [p.id, p.name]));

  const membership = new Map<string, MemberRole | null>();
  if (!isOwnerAdmin(actor)) {
    const rows = await db
      .select({ projectId: projectMembers.projectId, role: projectMembers.role })
      .from(projectMembers)
      .where(
        and(eq(projectMembers.userId, actor.id), inArray(projectMembers.projectId, projectIds)),
      );
    for (const r of rows) membership.set(r.projectId, r.role);
  }
  const roleFor = (projectId: string): MemberRole | null => membership.get(projectId) ?? null;

  const tsq = sql`plainto_tsquery('english', ${q})`;
  // Private-use delimiters, not <b>: the snippet is user text and is never treated as HTML.
  const headlineOptions = `MaxWords=20,MinWords=5,StartSel=${MATCH_START},StopSel=${MATCH_END}`;
  const results: SearchResult[] = [];

  // 2) Pages.
  const pageRows = await db
    .select({
      id: pages.id,
      projectId: pages.projectId,
      title: pages.title,
      visibility: pages.visibility,
      published: pages.published,
      authorId: pages.createdBy,
      snippet: sql<string>`ts_headline('english', coalesce(${pages.contentText}, ''), ${tsq}, ${headlineOptions})`,
    })
    .from(pages)
    .where(
      and(
        inArray(pages.projectId, projectIds),
        isNull(pages.archivedAt),
        sql`to_tsvector('english', coalesce(${pages.contentText}, '') || ' ' || ${pages.title}) @@ ${tsq}`,
      ),
    )
    .limit(CANDIDATES);

  for (const r of pageRows) {
    const ok = canAccess(
      actor,
      {
        type: 'page',
        orgId: actor.orgId,
        projectId: r.projectId,
        membership: roleFor(r.projectId),
        visibility: r.visibility,
        published: r.published,
        authorId: r.authorId,
      },
      'read',
    );
    if (!ok) continue;
    results.push({
      type: 'page',
      id: r.id,
      projectId: r.projectId,
      projectName: projectName.get(r.projectId) ?? '',
      title: r.title,
      snippet: r.snippet,
      link: `/projects/${r.projectId}/pages/${r.id}`,
    });
  }

  // 3) Tasks.
  const taskRows = await db
    .select({
      id: tasks.id,
      projectId: tasks.projectId,
      title: tasks.title,
      description: tasks.description,
      clientVisible: tasks.clientVisible,
    })
    .from(tasks)
    .where(
      and(
        inArray(tasks.projectId, projectIds),
        sql`to_tsvector('english', ${tasks.title} || ' ' || coalesce(${tasks.description}, '')) @@ ${tsq}`,
      ),
    )
    .limit(CANDIDATES);

  for (const r of taskRows) {
    const ok = canAccess(
      actor,
      {
        type: 'task',
        orgId: actor.orgId,
        projectId: r.projectId,
        membership: roleFor(r.projectId),
        clientVisible: r.clientVisible,
      },
      'read',
    );
    if (!ok) continue;
    results.push({
      type: 'task',
      id: r.id,
      projectId: r.projectId,
      projectName: projectName.get(r.projectId) ?? '',
      title: r.title,
      snippet: (r.description ?? '').slice(0, 120),
      // Deep-link to the task's panel, not just the project's task list.
      link: `/projects/${r.projectId}/tasks?task=${r.id}`,
    });
  }

  // 4) Comments — readable exactly when their parent page or task is.
  const commentRows = await db
    .select({
      id: comments.id,
      projectId: comments.projectId,
      entityType: comments.entityType,
      entityId: comments.entityId,
      authorId: comments.authorId,
      snippet: sql<string>`ts_headline('english', ${comments.body}, ${tsq}, ${headlineOptions})`,
    })
    .from(comments)
    .where(
      and(
        inArray(comments.projectId, projectIds),
        sql`to_tsvector('english', ${comments.body}) @@ ${tsq}`,
      ),
    )
    .orderBy(desc(comments.createdAt))
    .limit(CANDIDATES);

  const idsOf = (type: 'page' | 'task') =>
    commentRows.filter((r) => r.entityType === type).map((r) => r.entityId);
  const pageIds = idsOf('page');
  const taskIds = idsOf('task');
  const [parentPages, parentTasks] = await Promise.all([
    pageIds.length > 0
      ? db
          .select({
            id: pages.id,
            title: pages.title,
            visibility: pages.visibility,
            published: pages.published,
            authorId: pages.createdBy,
          })
          .from(pages)
          .where(and(inArray(pages.id, pageIds), isNull(pages.archivedAt)))
      : [],
    taskIds.length > 0
      ? db
          .select({ id: tasks.id, title: tasks.title, clientVisible: tasks.clientVisible })
          .from(tasks)
          .where(inArray(tasks.id, taskIds))
      : [],
  ]);
  const pageById = new Map(parentPages.map((p) => [p.id, p]));
  const taskById = new Map(parentTasks.map((t) => [t.id, t]));

  for (const r of commentRows) {
    const page = r.entityType === 'page' ? pageById.get(r.entityId) : undefined;
    const task = r.entityType === 'task' ? taskById.get(r.entityId) : undefined;
    const parent = page
      ? {
          type: 'page' as const,
          visibility: page.visibility,
          published: page.published,
          authorId: page.authorId,
        }
      : task
        ? { type: 'task' as const, clientVisible: task.clientVisible }
        : null;
    if (!parent) continue;
    const ok = canAccess(
      actor,
      {
        type: 'comment',
        orgId: actor.orgId,
        projectId: r.projectId,
        membership: roleFor(r.projectId),
        authorId: r.authorId,
        parent,
      },
      'read',
    );
    if (!ok) continue;
    results.push({
      type: 'comment',
      id: r.id,
      projectId: r.projectId,
      projectName: projectName.get(r.projectId) ?? '',
      title: `Comment on ${page?.title ?? task?.title ?? 'a deleted item'}`,
      snippet: r.snippet,
      link:
        r.entityType === 'page'
          ? `/projects/${r.projectId}/pages/${r.entityId}`
          : `/projects/${r.projectId}/tasks?task=${r.entityId}`,
    });
  }

  const counts = { page: 0, task: 0, comment: 0 };
  return results.filter((r) => (counts[r.type] += 1) <= MAX_PER_TYPE);
}
