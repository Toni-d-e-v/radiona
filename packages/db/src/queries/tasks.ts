import { and, asc, desc, eq, inArray, isNull, lt, max, ne, or } from 'drizzle-orm';
import { isUuid, type Actor } from '@radiona/shared';
import { db } from '../client';
import { clients, comments, projectMembers, projects, tasks, users } from '../schema';

export type TaskRow = typeof tasks.$inferSelect;
export type TaskStatus = TaskRow['status'];
export type TaskPriority = TaskRow['priority'];

export interface TaskListItem {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  assigneeName: string | null;
  dueDate: string | null;
  clientVisible: boolean;
  sortOrder: number;
}

function isOwnerAdmin(actor: Actor): boolean {
  return actor.orgRole === 'owner' || actor.orgRole === 'admin';
}

const cols = {
  id: tasks.id,
  projectId: tasks.projectId,
  projectName: projects.name,
  title: tasks.title,
  description: tasks.description,
  status: tasks.status,
  priority: tasks.priority,
  assigneeId: tasks.assigneeId,
  assigneeName: users.name,
  dueDate: tasks.dueDate,
  clientVisible: tasks.clientVisible,
  sortOrder: tasks.sortOrder,
};

export async function listTasksForProject(projectId: string): Promise<TaskListItem[]> {
  return db
    .select(cols)
    .from(tasks)
    .innerJoin(projects, eq(projects.id, tasks.projectId))
    .leftJoin(users, eq(users.id, tasks.assigneeId))
    .where(eq(tasks.projectId, projectId))
    .orderBy(asc(tasks.sortOrder), desc(tasks.createdAt));
}

export interface GlobalTaskFilters {
  status?: TaskStatus;
  assigneeId?: string;
  projectId?: string;
  /** Not done, and due before this yyyy-mm-dd. */
  overdueOn?: string;
}

/**
 * Tasks across every project the actor can access, for the dashboard table.
 * Access is enforced by the project scoping (owner/admin: all; others: their
 * memberships) — never returns tasks from projects the actor can't see.
 */
export async function listTasksForActor(
  actor: Actor,
  filters: GlobalTaskFilters = {},
): Promise<TaskListItem[]> {
  // A malformed id from the URL matches nothing.
  if (filters.assigneeId && !isUuid(filters.assigneeId)) return [];
  if (filters.projectId && !isUuid(filters.projectId)) return [];

  const conditions = [eq(clients.orgId, actor.orgId), isNull(clients.archivedAt)];
  if (filters.status) conditions.push(eq(tasks.status, filters.status));
  if (filters.assigneeId) conditions.push(eq(tasks.assigneeId, filters.assigneeId));
  if (filters.projectId) conditions.push(eq(tasks.projectId, filters.projectId));

  if (filters.overdueOn) {
    conditions.push(lt(tasks.dueDate, filters.overdueOn), ne(tasks.status, 'done'));
  }

  const base = db
    .select(cols)
    .from(tasks)
    .innerJoin(projects, eq(projects.id, tasks.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .leftJoin(users, eq(users.id, tasks.assigneeId));

  if (isOwnerAdmin(actor)) {
    return base.where(and(...conditions)).orderBy(desc(tasks.updatedAt));
  }

  return base
    .innerJoin(
      projectMembers,
      and(eq(projectMembers.projectId, tasks.projectId), eq(projectMembers.userId, actor.id)),
    )
    .where(
      and(
        ...conditions,
        // Guests — including staff added to a project as one — see shared tasks only.
        or(
          actor.kind === 'staff' ? ne(projectMembers.role, 'client_guest') : undefined,
          eq(tasks.clientVisible, true),
        ),
      ),
    )
    .orderBy(desc(tasks.updatedAt));
}

export async function getTaskById(id: string): Promise<TaskRow | undefined> {
  if (!isUuid(id)) return undefined;
  return db.query.tasks.findFirst({ where: eq(tasks.id, id) });
}

export interface TaskAuthContext {
  taskId: string;
  projectId: string;
  orgId: string;
  clientVisible: boolean;
}

export async function getTaskAuthContext(taskId: string): Promise<TaskAuthContext | undefined> {
  if (!isUuid(taskId)) return undefined;
  const [row] = await db
    .select({
      taskId: tasks.id,
      projectId: tasks.projectId,
      orgId: clients.orgId,
      clientVisible: tasks.clientVisible,
    })
    .from(tasks)
    .innerJoin(projects, eq(projects.id, tasks.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(eq(tasks.id, taskId))
    .limit(1);
  return row;
}

export interface CreateTaskInput {
  projectId: string;
  title: string;
  createdBy: string;
}

export async function createTask(input: CreateTaskInput): Promise<TaskRow> {
  // New tasks go last, so a typed-in backlog keeps the order it was typed in.
  const [last] = await db
    .select({ value: max(tasks.sortOrder) })
    .from(tasks)
    .where(eq(tasks.projectId, input.projectId));
  const [row] = await db
    .insert(tasks)
    .values({
      projectId: input.projectId,
      title: input.title,
      createdBy: input.createdBy,
      sortOrder: (last?.value ?? 0) + 1,
    })
    .returning();
  if (!row) throw new Error('failed to create task');
  return row;
}

export interface UpdateTaskPatch {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string | null;
  dueDate?: string | null;
  clientVisible?: boolean;
}

export async function updateTask(id: string, patch: UpdateTaskPatch): Promise<void> {
  await db
    .update(tasks)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(tasks.id, id));
}

export async function deleteTask(id: string): Promise<void> {
  // Comments are polymorphic (no FK), so they must be removed explicitly.
  await db.transaction(async (tx) => {
    await tx
      .delete(comments)
      .where(and(eq(comments.entityType, 'task'), eq(comments.entityId, id)));
    await tx.delete(tasks).where(eq(tasks.id, id));
  });
}

/**
 * Board drag: move `taskId` into `status`, positioned immediately before
 * `beforeTaskId` (or last when null). Status and position change together in one
 * transaction — a dropped card that landed in the right column but the wrong
 * place would be worse than not reordering at all.
 *
 * Sort orders of the destination column are rewritten densely from 1 so repeated
 * drags can't drift into collisions.
 */
export async function reorderTask(
  taskId: string,
  status: TaskStatus,
  beforeTaskId: string | null,
): Promise<void> {
  await db.transaction(async (tx) => {
    const task = await tx.query.tasks.findFirst({ where: eq(tasks.id, taskId) });
    if (!task) return;

    const column = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.projectId, task.projectId), eq(tasks.status, status)))
      .orderBy(asc(tasks.sortOrder), desc(tasks.createdAt));

    const ordered = column.map((row) => row.id).filter((id) => id !== taskId);
    const at = beforeTaskId ? ordered.indexOf(beforeTaskId) : -1;
    ordered.splice(at < 0 ? ordered.length : at, 0, taskId);

    for (const [index, id] of ordered.entries()) {
      await tx
        .update(tasks)
        .set({
          sortOrder: index + 1,
          ...(id === taskId ? { status, updatedAt: new Date() } : {}),
        })
        .where(eq(tasks.id, id));
    }
  });
}

/** Assignable users for a project (its staff members). */
export async function listProjectAssignees(
  projectId: string,
): Promise<{ id: string; name: string }[]> {
  const rows = await db
    .select({ id: users.id, name: users.name, kind: users.kind })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(users.kind, 'staff'),
        ne(projectMembers.role, 'client_guest'),
      ),
    )
    .orderBy(asc(users.name));
  return rows.map((r) => ({ id: r.id, name: r.name }));
}

/** Assignable staff per project, for lists that span projects. */
export async function listAssigneesByProject(
  projectIds: string[],
): Promise<Record<string, { id: string; name: string }[]>> {
  if (projectIds.length === 0) return {};
  const rows = await db
    .select({ projectId: projectMembers.projectId, id: users.id, name: users.name })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .where(
      and(
        inArray(projectMembers.projectId, projectIds),
        eq(users.kind, 'staff'),
        ne(projectMembers.role, 'client_guest'),
      ),
    )
    .orderBy(asc(users.name));
  const result: Record<string, { id: string; name: string }[]> = {};
  for (const row of rows) (result[row.projectId] ??= []).push({ id: row.id, name: row.name });
  return result;
}
