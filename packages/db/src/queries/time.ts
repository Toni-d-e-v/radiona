import { isUuid } from '@radiona/shared';
import { and, desc, eq, gte, isNotNull, isNull, lt, sql } from 'drizzle-orm';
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

export interface UnbilledProject {
  projectId: string;
  projectName: string;
  clientName: string;
  minutes: number;
  amountCents: number;
  /** Entries that can't be invoiced until someone sets their rate. */
  missingRate: number;
}

/** Finished billable time that is not on an invoice yet, per project. */
export async function listUnbilledByProject(orgId: string): Promise<UnbilledProject[]> {
  const minutes = sql<number>`sum(${timeEntries.minutes})::int`;
  return db
    .select({
      projectId: projects.id,
      projectName: projects.name,
      clientName: clients.name,
      minutes,
      amountCents: sql<number>`coalesce(sum(round(${timeEntries.minutes} * ${timeEntries.rateCents} / 60.0)), 0)::int`,
      missingRate: sql<number>`(count(*) filter (where ${timeEntries.rateCents} is null))::int`,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(projects.id, timeEntries.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(
      and(
        eq(clients.orgId, orgId),
        isNull(clients.archivedAt),
        eq(timeEntries.billable, true),
        eq(timeEntries.invoiced, false),
        isNotNull(timeEntries.endedAt),
      ),
    )
    .groupBy(projects.id, projects.name, clients.name)
    .orderBy(desc(minutes));
}
