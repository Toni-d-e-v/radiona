import { and, eq, inArray, sql } from 'drizzle-orm';
import { canAccess, type Actor, type MemberRole } from '@radiona/shared';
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
        .where(eq(clients.orgId, actor.orgId))
    : await db
        .select({ id: projects.id, name: projects.name })
        .from(projects)
        .innerJoin(clients, eq(clients.id, projects.clientId))
        .innerJoin(
          projectMembers,
          and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, actor.id)),
        )
        .where(eq(clients.orgId, actor.orgId));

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
      snippet: sql<string>`ts_headline('english', coalesce(${pages.contentText}, ''), ${tsq}, 'MaxWords=20,MinWords=5')`,
    })
    .from(pages)
    .where(
      and(
        inArray(pages.projectId, projectIds),
        sql`to_tsvector('english', coalesce(${pages.contentText}, '') || ' ' || ${pages.title}) @@ ${tsq}`,
      ),
    )
    .limit(30);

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
    .limit(30);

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

  // 4) Comments (staff on the project; guests only where they can read the project).
  const commentRows = await db
    .select({
      id: comments.id,
      projectId: comments.projectId,
      snippet: sql<string>`ts_headline('english', ${comments.body}, ${tsq}, 'MaxWords=20,MinWords=5')`,
    })
    .from(comments)
    .where(
      and(
        inArray(comments.projectId, projectIds),
        sql`to_tsvector('english', ${comments.body}) @@ ${tsq}`,
      ),
    )
    .limit(30);

  for (const r of commentRows) {
    // A staff member of the project can read its comments; guests are excluded
    // here (their comment visibility is entity-specific and handled in-context).
    const role = roleFor(r.projectId);
    const canSee = isOwnerAdmin(actor) || role === 'lead' || role === 'member';
    if (!canSee) continue;
    results.push({
      type: 'comment',
      id: r.id,
      projectId: r.projectId,
      projectName: projectName.get(r.projectId) ?? '',
      title: 'Comment',
      snippet: r.snippet,
      link: `/projects/${r.projectId}`,
    });
  }

  return results;
}
