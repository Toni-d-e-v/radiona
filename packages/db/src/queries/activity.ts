import { desc, eq } from 'drizzle-orm';
import { db } from '../client';
import { activityLog, users } from '../schema';

export interface RecordActivityInput {
  orgId: string;
  projectId?: string | null;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: unknown;
}

export async function recordActivity(input: RecordActivityInput): Promise<void> {
  await db.insert(activityLog).values({
    orgId: input.orgId,
    projectId: input.projectId ?? null,
    actorId: input.actorId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    metadata: input.metadata ?? null,
  });
}

export interface ActivityItem {
  id: string;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: Date;
  projectId: string | null;
}

export async function listProjectActivity(projectId: string): Promise<ActivityItem[]> {
  return db
    .select({
      id: activityLog.id,
      actorName: users.name,
      action: activityLog.action,
      entityType: activityLog.entityType,
      entityId: activityLog.entityId,
      createdAt: activityLog.createdAt,
      projectId: activityLog.projectId,
    })
    .from(activityLog)
    .leftJoin(users, eq(users.id, activityLog.actorId))
    .where(eq(activityLog.projectId, projectId))
    .orderBy(desc(activityLog.createdAt))
    .limit(50);
}

export async function listOrgActivity(orgId: string): Promise<ActivityItem[]> {
  return db
    .select({
      id: activityLog.id,
      actorName: users.name,
      action: activityLog.action,
      entityType: activityLog.entityType,
      entityId: activityLog.entityId,
      createdAt: activityLog.createdAt,
      projectId: activityLog.projectId,
    })
    .from(activityLog)
    .leftJoin(users, eq(users.id, activityLog.actorId))
    .where(eq(activityLog.orgId, orgId))
    .orderBy(desc(activityLog.createdAt))
    .limit(100);
}
