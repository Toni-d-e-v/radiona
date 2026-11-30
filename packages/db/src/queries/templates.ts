import { desc, eq } from 'drizzle-orm';
import {
  isUuid,
  templateStructureSchema,
  type TemplatePage,
  type TemplateStructure,
} from '@radiona/shared';
import { db } from '../client';
import { projectTemplates } from '../schema';
import { listPageContents, listPagesForProject } from './pages';
import { listTasksForProject } from './tasks';
import { createProject } from './projects';
import { createPage } from './pages';
import { createTask, updateTask } from './tasks';
import { addProjectMember } from './members';

export type TemplateRow = typeof projectTemplates.$inferSelect;

export async function listTemplates(orgId: string): Promise<TemplateRow[]> {
  return db
    .select()
    .from(projectTemplates)
    .where(eq(projectTemplates.orgId, orgId))
    .orderBy(desc(projectTemplates.createdAt));
}

export async function getTemplateById(id: string): Promise<TemplateRow | undefined> {
  if (!isUuid(id)) return undefined;
  return db.query.projectTemplates.findFirst({ where: eq(projectTemplates.id, id) });
}

/** Snapshot a project's page tree + task set into a reusable template. */
export async function saveProjectAsTemplate(input: {
  orgId: string;
  projectId: string;
  name: string;
  description?: string;
  createdBy: string;
}): Promise<TemplateRow> {
  const [flatPages, contents, tasks] = await Promise.all([
    listPagesForProject(input.projectId),
    listPageContents(input.projectId),
    listTasksForProject(input.projectId),
  ]);

  // Rebuild the page hierarchy (title/icon/visibility/children) from the flat list.
  const byParent = new Map<string | null, typeof flatPages>();
  for (const p of flatPages) {
    const list = byParent.get(p.parentId) ?? [];
    list.push(p);
    byParent.set(p.parentId, list);
  }
  const buildPages = (parentId: string | null): TemplatePage[] =>
    (byParent.get(parentId) ?? []).map((p) => ({
      title: p.title,
      icon: p.icon,
      visibility: p.visibility,
      content: contents.get(p.id)?.content ?? null,
      contentText: contents.get(p.id)?.contentText ?? null,
      children: buildPages(p.id),
    }));

  const structure: TemplateStructure = {
    pages: buildPages(null),
    tasks: tasks.map((t) => ({
      title: t.title,
      description: t.description,
      priority: t.priority,
      clientVisible: t.clientVisible,
    })),
  };

  const [row] = await db
    .insert(projectTemplates)
    .values({
      orgId: input.orgId,
      name: input.name,
      description: input.description ?? null,
      structure,
      createdBy: input.createdBy,
    })
    .returning();
  if (!row) throw new Error('failed to save template');
  return row;
}

/** Create a new project by cloning a template's pages tree + task set. */
export async function createProjectFromTemplate(input: {
  clientId: string;
  templateId: string;
  name: string;
  createdBy: string;
}): Promise<{ projectId: string }> {
  const template = await getTemplateById(input.templateId);
  if (!template) throw new Error('template not found');
  return createProjectFromStructure({
    ...input,
    structure: templateStructureSchema.parse(template.structure),
  });
}

/** Create a project from a structure: a saved template's, or a built-in starter's. */
export async function createProjectFromStructure(input: {
  clientId: string;
  name: string;
  createdBy: string;
  structure: TemplateStructure;
}): Promise<{ projectId: string }> {
  const { structure } = input;

  const project = await createProject({
    clientId: input.clientId,
    name: input.name,
    createdBy: input.createdBy,
  });
  await addProjectMember(project.id, input.createdBy, 'lead');

  // Recreate pages depth-first, preserving parent relationships.
  const clonePages = async (pages: TemplatePage[], parentId: string | null): Promise<void> => {
    for (const page of pages) {
      const created = await createPage({
        projectId: project.id,
        title: page.title,
        parentId,
        visibility: page.visibility,
        icon: page.icon,
        content: page.content,
        contentText: page.contentText,
        createdBy: input.createdBy,
      });
      await clonePages(page.children, created.id);
    }
  };
  await clonePages(structure.pages, null);

  for (const task of structure.tasks) {
    const created = await createTask({
      projectId: project.id,
      title: task.title,
      createdBy: input.createdBy,
    });
    await updateTask(created.id, {
      description: task.description,
      priority: task.priority,
      clientVisible: task.clientVisible,
    });
  }

  return { projectId: project.id };
}

export async function deleteTemplate(id: string): Promise<void> {
  await db.delete(projectTemplates).where(eq(projectTemplates.id, id));
}
