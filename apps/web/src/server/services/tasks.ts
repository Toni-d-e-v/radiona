import 'server-only';
import {
  canUserAccessTask,
  createTask,
  getTaskAuthContext,
  getTaskById,
  listTasksForProject,
  recordActivity,
  updateTask,
  type TaskListItem,
} from '@radiona/db';
import { apiCreateTaskSchema, apiUpdateTaskSchema, canAccess, type Actor } from '@radiona/shared';
import { ApiError } from '@/lib/api-auth';
import { projectFor } from './access';
import { parseInput } from './parse';

/** Tasks for API callers. Client-visible flags stay a UI decision (sharing rules). */

export type ApiTask = Omit<TaskListItem, 'sortOrder'>;

const toApi = ({ sortOrder: _sortOrder, ...task }: TaskListItem): ApiTask => task;

export async function listTasks(actor: Actor, projectId: string): Promise<ApiTask[]> {
  const { orgId, membership, grants } = await projectFor(actor, projectId);
  const all = await listTasksForProject(projectId);
  return all
    .filter((task) =>
      canAccess(
        actor,
        { type: 'task', orgId, projectId, membership, grants, clientVisible: task.clientVisible },
        'read',
      ),
    )
    .map(toApi);
}

async function taskInList(actor: Actor, projectId: string, taskId: string): Promise<ApiTask> {
  const task = (await listTasks(actor, projectId)).find((t) => t.id === taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  return task;
}

export async function createTaskFor(
  actor: Actor,
  projectId: string,
  input: unknown,
): Promise<ApiTask> {
  const data = parseInput(apiCreateTaskSchema, input);
  const { orgId } = await projectFor(actor, projectId, 'write');
  const task = await createTask({ projectId, title: data.title, createdBy: actor.id });
  const { title: _title, ...rest } = data;
  if (Object.keys(rest).length > 0) await updateTask(task.id, rest);
  await recordActivity({
    orgId,
    projectId,
    actorId: actor.id,
    action: 'created',
    entityType: 'task',
    entityId: task.id,
  });
  return taskInList(actor, projectId, task.id);
}

export async function updateTaskFor(
  actor: Actor,
  taskId: string,
  input: unknown,
): Promise<ApiTask> {
  const data = parseInput(apiUpdateTaskSchema, input);
  const [task, ctx] = await Promise.all([getTaskById(taskId), getTaskAuthContext(taskId)]);
  if (!task || !ctx || !(await canUserAccessTask(actor.id, taskId, 'read'))) {
    throw new ApiError(404, 'Task not found');
  }
  if (!(await canUserAccessTask(actor.id, taskId, 'write'))) {
    throw new ApiError(403, 'You can’t edit this task');
  }
  await updateTask(taskId, data);
  if (data.status && data.status !== task.status) {
    await recordActivity({
      orgId: ctx.orgId,
      projectId: ctx.projectId,
      actorId: actor.id,
      action: data.status === 'done' ? 'completed' : 'updated',
      entityType: 'task',
      entityId: taskId,
    });
  }
  return taskInList(actor, ctx.projectId, taskId);
}
