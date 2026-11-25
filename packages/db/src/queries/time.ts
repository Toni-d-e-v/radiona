import { and, desc, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm';
import { db } from '../client';
import { clients, projects, tasks, timeEntries, users } from '../schema';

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
  // Only one running timer per user — stop any existing one first.
  const running = await getRunningTimer(input.userId);
  if (running) await stopTimer(running.id);

  const [row] = await db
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
}

export async function stopTimer(entryId: string): Promise<void> {
  const entry = await db.query.timeEntries.findFirst({ where: eq(timeEntries.id, entryId) });
  if (!entry || entry.endedAt) return;
  const endedAt = new Date();
  const minutes = Math.max(1, Math.round((endedAt.getTime() - entry.startedAt.getTime()) / 60000));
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

export async function listTimeEntries(projectId: string): Promise<TimeEntryItem[]> {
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
    .where(eq(timeEntries.projectId, projectId))
    .orderBy(desc(timeEntries.startedAt));
}

/** Billable, not-yet-invoiced, completed entries for a project (invoice source). */
export async function listBillableUninvoiced(projectId: string): Promise<TimeEntryItem[]> {
  const rows = await listTimeEntries(projectId);
  return rows.filter((e) => e.billable && !e.invoiced && e.endedAt !== null);
}

export async function getTimeEntryById(id: string): Promise<TimeEntryRow | undefined> {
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

export async function markEntriesInvoiced(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await db
    .update(timeEntries)
    .set({ invoiced: true, updatedAt: new Date() })
    .where(inArray(timeEntries.id, ids));
}

export interface TimeReportRow {
  projectId: string;
  projectName: string;
  clientName: string;
  totalMinutes: number;
  billableMinutes: number;
}

/** Time totals per project across the org for a date range. */
export async function timeReport(orgId: string, from?: Date, to?: Date): Promise<TimeReportRow[]> {
  const conditions = [eq(clients.orgId, orgId)];
  if (from) conditions.push(gte(timeEntries.startedAt, from));
  if (to) conditions.push(lte(timeEntries.startedAt, to));

  return db
    .select({
      projectId: projects.id,
      projectName: projects.name,
      clientName: clients.name,
      totalMinutes: sql<number>`coalesce(sum(${timeEntries.minutes}), 0)::int`,
      billableMinutes: sql<number>`coalesce(sum(case when ${timeEntries.billable} then ${timeEntries.minutes} else 0 end), 0)::int`,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(projects.id, timeEntries.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(and(...conditions))
    .groupBy(projects.id, projects.name, clients.name);
}
