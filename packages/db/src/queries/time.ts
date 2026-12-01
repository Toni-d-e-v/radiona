import { isUuid } from '@radiona/shared';
import { and, asc, desc, eq, gte, isNotNull, isNull, lt, ne, sql } from 'drizzle-orm';
import { db } from '../client';
import { clients, organizations, projects, tasks, timeEntries, users } from '../schema';

export type TimeEntryRow = typeof timeEntries.$inferSelect;

export interface TimeEntryItem {
  id: string;
  description: string | null;
  minutes: number;
  startedAt: Date;
  endedAt: Date | null;
  billable: boolean;
  rateCents: number | null;
  invoiced: boolean;
  userName: string | null;
  taskTitle: string | null;
}

export async function getRunningTimer(userId: string): Promise<TimeEntryRow | undefined> {
  return db.query.timeEntries.findFirst({
    where: and(eq(timeEntries.userId, userId), isNull(timeEntries.endedAt)),
  });
}

export interface RunningTimerDetail {
  id: string;
  projectId: string;
  projectName: string;
  clientName: string;
  description: string | null;
  startedAt: Date;
}

/**
 * The actor's running timer with enough context to render it anywhere in the
 * shell. A timer that is only visible on the project page it was started from is
 * a timer people forget to stop.
 */
export async function getRunningTimerDetail(
  userId: string,
): Promise<RunningTimerDetail | undefined> {
  const [row] = await db
    .select({
      id: timeEntries.id,
      projectId: timeEntries.projectId,
      projectName: projects.name,
      clientName: clients.name,
      description: timeEntries.description,
      startedAt: timeEntries.startedAt,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(projects.id, timeEntries.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(and(eq(timeEntries.userId, userId), isNull(timeEntries.endedAt)))
    .limit(1);
  return row;
}

export async function startTimer(input: {
  projectId: string;
  taskId?: string | null;
  userId: string;
  description?: string;
  rateCents?: number | null;
}): Promise<TimeEntryRow> {
  return db.transaction(async (tx) => {
    // Serialize per user: two rapid starts must not leave two timers running.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, input.userId)).for('update');
    const running = await tx
      .select()
      .from(timeEntries)
      .where(and(eq(timeEntries.userId, input.userId), isNull(timeEntries.endedAt)));
    const now = new Date();
    for (const entry of running) {
      await tx
        .update(timeEntries)
        .set({ endedAt: now, minutes: elapsedMinutes(entry.startedAt, now), updatedAt: now })
        .where(eq(timeEntries.id, entry.id));
    }
    const [row] = await tx
      .insert(timeEntries)
      .values({
        projectId: input.projectId,
        taskId: input.taskId ?? null,
        userId: input.userId,
        description: input.description ?? null,
        minutes: 0,
        startedAt: new Date(),
        endedAt: null,
        rateCents: input.rateCents ?? null,
      })
      .returning();
    if (!row) throw new Error('failed to start timer');
    return row;
  });
}

function elapsedMinutes(from: Date, to: Date): number {
  return Math.max(1, Math.round((to.getTime() - from.getTime()) / 60000));
}

export async function stopTimer(entryId: string): Promise<void> {
  const entry = await db.query.timeEntries.findFirst({ where: eq(timeEntries.id, entryId) });
  if (!entry || entry.endedAt) return;
  const endedAt = new Date();
  const minutes = elapsedMinutes(entry.startedAt, endedAt);
  await db
    .update(timeEntries)
    .set({ endedAt, minutes, updatedAt: new Date() })
    .where(eq(timeEntries.id, entryId));
}

export async function createManualEntry(input: {
  projectId: string;
  taskId?: string | null;
  userId: string;
  description?: string;
  minutes: number;
  billable: boolean;
  rateCents?: number | null;
  startedAt?: Date;
}): Promise<TimeEntryRow> {
  const startedAt = input.startedAt ?? new Date();
  const [row] = await db
    .insert(timeEntries)
    .values({
      projectId: input.projectId,
      taskId: input.taskId ?? null,
      userId: input.userId,
      description: input.description ?? null,
      minutes: input.minutes,
      startedAt,
      endedAt: startedAt,
      billable: input.billable,
      rateCents: input.rateCents ?? null,
    })
    .returning();
  if (!row) throw new Error('failed to create time entry');
  return row;
}

/** A project's time, newest first; `onlyUserId` limits it to one person's own entries. */
export async function listTimeEntries(
  projectId: string,
  onlyUserId?: string,
): Promise<TimeEntryItem[]> {
  return db
    .select({
      id: timeEntries.id,
      description: timeEntries.description,
      minutes: timeEntries.minutes,
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
      billable: timeEntries.billable,
      rateCents: timeEntries.rateCents,
      invoiced: timeEntries.invoiced,
      userName: users.name,
      taskTitle: tasks.title,
    })
    .from(timeEntries)
    .leftJoin(users, eq(users.id, timeEntries.userId))
    .leftJoin(tasks, eq(tasks.id, timeEntries.taskId))
    .where(
      onlyUserId
        ? and(eq(timeEntries.projectId, projectId), eq(timeEntries.userId, onlyUserId))
        : eq(timeEntries.projectId, projectId),
    )
    .orderBy(desc(timeEntries.startedAt));
}

export async function getTimeEntryById(id: string): Promise<TimeEntryRow | undefined> {
  if (!isUuid(id)) return undefined;
  return db.query.timeEntries.findFirst({ where: eq(timeEntries.id, id) });
}

export interface UpdateTimeEntryPatch {
  description?: string | null;
  minutes?: number;
  billable?: boolean;
  rateCents?: number | null;
}

export async function updateTimeEntry(id: string, patch: UpdateTimeEntryPatch): Promise<void> {
  await db
    .update(timeEntries)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(timeEntries.id, id));
}

export async function deleteTimeEntry(id: string): Promise<void> {
  await db.delete(timeEntries).where(eq(timeEntries.id, id));
}

export type TimeReportGroup = 'project' | 'user' | 'client';

export interface TimeReportRow {
  id: string;
  label: string;
  detail: string | null;
  totalMinutes: number;
  billableMinutes: number;
}

/** Time totals across the org for a date range, grouped by project, person or client. */
export async function timeReport(
  orgId: string,
  { from, to, groupBy = 'project' }: { from?: Date; to?: Date; groupBy?: TimeReportGroup } = {},
): Promise<TimeReportRow[]> {
  const conditions = [eq(clients.orgId, orgId)];
  if (from) conditions.push(gte(timeEntries.startedAt, from));
  if (to) conditions.push(lt(timeEntries.startedAt, to));

  const key = { project: projects.id, user: users.id, client: clients.id }[groupBy];
  const label = { project: projects.name, user: users.name, client: clients.name }[groupBy];
  const detail = groupBy === 'project' ? sql<string | null>`min(${clients.name})` : sql<null>`null`;

  return db
    .select({
      id: key,
      label,
      detail,
      totalMinutes: sql<number>`coalesce(sum(${timeEntries.minutes}), 0)::int`,
      billableMinutes: sql<number>`coalesce(sum(case when ${timeEntries.billable} then ${timeEntries.minutes} else 0 end), 0)::int`,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(projects.id, timeEntries.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .innerJoin(users, eq(users.id, timeEntries.userId))
    .where(and(...conditions))
    .groupBy(key, label)
    .orderBy(label);
}

/** What an hour on this project costs unless an entry says otherwise. */
const defaultRate = sql<
  number | null
>`coalesce(${projects.rateCents}, ${organizations.defaultRateCents})`;

/** Projects not archived, of clients not archived, each with the hourly rate new time gets. */
export async function listProjectRates(
  orgId: string,
): Promise<{ id: string; clientId: string; name: string; rateCents: number | null }[]> {
  return db
    .select({
      id: projects.id,
      clientId: projects.clientId,
      name: projects.name,
      rateCents: defaultRate,
    })
    .from(projects)
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .innerJoin(organizations, eq(organizations.id, clients.orgId))
    .where(
      and(eq(clients.orgId, orgId), ne(projects.status, 'archived'), isNull(clients.archivedAt)),
    )
    .orderBy(asc(projects.name));
}

export async function getDefaultRate(projectId: string): Promise<number | null> {
  const [row] = await db
    .select({ rate: defaultRate })
    .from(projects)
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .innerJoin(organizations, eq(organizations.id, clients.orgId))
    .where(eq(projects.id, projectId))
    .limit(1);
  return row?.rate ?? null;
}

export interface UnbilledEntry {
  id: string;
  clientId: string;
  clientName: string;
  projectId: string;
  projectName: string;
  description: string | null;
  minutes: number;
  startedAt: Date;
  userName: string;
  /** The entry's own rate, or the default. Null can't be invoiced yet. */
  rateCents: number | null;
}

/** Finished billable time that is not on an invoice yet, oldest first. */
export async function listUnbilledEntries(
  orgId: string,
  projectId?: string,
): Promise<UnbilledEntry[]> {
  const conditions = [
    eq(clients.orgId, orgId),
    isNull(clients.archivedAt),
    eq(timeEntries.billable, true),
    eq(timeEntries.invoiced, false),
    isNotNull(timeEntries.endedAt),
  ];
  if (projectId) conditions.push(eq(projects.id, projectId));
  return db
    .select({
      id: timeEntries.id,
      clientId: clients.id,
      clientName: clients.name,
      projectId: projects.id,
      projectName: projects.name,
      description: timeEntries.description,
      minutes: timeEntries.minutes,
      startedAt: timeEntries.startedAt,
      userName: users.name,
      rateCents: sql<number | null>`coalesce(${timeEntries.rateCents}, ${defaultRate})`,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(projects.id, timeEntries.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .innerJoin(organizations, eq(organizations.id, clients.orgId))
    .innerJoin(users, eq(users.id, timeEntries.userId))
    .where(and(...conditions))
    .orderBy(asc(timeEntries.startedAt));
}

export interface ProjectTimeRow {
  id: string;
  label: string;
  totalMinutes: number;
  billableMinutes: number;
}

/**
 * One project's time for a date range, grouped by task (entries without one
 * fall under "No task") or by person. For the time report block in documents.
 */
export async function projectTimeReport(
  projectId: string,
  {
    from,
    to,
    groupBy,
    billableOnly,
  }: { from?: Date; to?: Date; groupBy: 'task' | 'user'; billableOnly: boolean },
): Promise<ProjectTimeRow[]> {
  if (!isUuid(projectId)) return [];
  const conditions = [eq(timeEntries.projectId, projectId), isNotNull(timeEntries.endedAt)];
  if (from) conditions.push(gte(timeEntries.startedAt, from));
  if (to) conditions.push(lt(timeEntries.startedAt, to));
  if (billableOnly) conditions.push(eq(timeEntries.billable, true));

  const totals = {
    totalMinutes: sql<number>`coalesce(sum(${timeEntries.minutes}), 0)::int`,
    billableMinutes: sql<number>`coalesce(sum(case when ${timeEntries.billable} then ${timeEntries.minutes} else 0 end), 0)::int`,
  };
  if (groupBy === 'user') {
    return db
      .select({ id: users.id, label: users.name, ...totals })
      .from(timeEntries)
      .innerJoin(users, eq(users.id, timeEntries.userId))
      .where(and(...conditions))
      .groupBy(users.id, users.name)
      .orderBy(users.name);
  }
  const rows = await db
    .select({ id: tasks.id, label: tasks.title, ...totals })
    .from(timeEntries)
    .leftJoin(tasks, eq(tasks.id, timeEntries.taskId))
    .where(and(...conditions))
    .groupBy(tasks.id, tasks.title)
    .orderBy(tasks.title);
  return rows.map((row) => ({
    id: row.id ?? 'none',
    label: row.label ?? 'No task',
    totalMinutes: row.totalMinutes,
    billableMinutes: row.billableMinutes,
  }));
}
