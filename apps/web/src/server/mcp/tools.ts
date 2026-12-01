import 'server-only';
import type { Actor } from '@radiona/shared';
import { ApiError } from '@/lib/api-auth';
import { listInvoicesFor, projectTime, readInvoice } from '../services/billing';
import { listCodeFiles, listRepos, readCode } from '../services/code';
import { linkRepoFor, repoView, syncRepoFor } from '../services/repo-links';
import { createPageFor, listPages, readPage, updatePageFor } from '../services/pages';
import { createTaskFor, listTasks, updateTaskFor } from '../services/tasks';
import {
  createClientFor,
  createProjectFor,
  listClients,
  listProjects,
  search,
} from '../services/workspace';

/**
 * The MCP tools (build-plan Phase 15). Each is a thin wrapper over the same
 * service the REST API uses, so the token user's permissions apply unchanged.
 * Arguments are snake_case for models; bodies are validated by the services' zod
 * schemas, so the JSON schemas here only guide the model.
 */

type Json = Record<string, unknown>;

export interface McpTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  /** Changes something: never offered to read-only tokens. */
  write: boolean;
  run: (actor: Actor, args: Json) => Promise<unknown>;
}

const uuid = (description: string) => ({ type: 'string', format: 'uuid', description });
const object = (properties: Json, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});

function str(args: Json, key: string): string {
  const value = args[key];
  if (typeof value !== 'string' || !value) throw new ApiError(400, `${key} is required`);
  return value;
}
const opt = (args: Json, key: string): string | undefined =>
  typeof args[key] === 'string' ? (args[key] as string) : undefined;
const num = (args: Json, key: string): number | undefined =>
  typeof args[key] === 'number' ? (args[key] as number) : undefined;

const VISIBILITY = {
  type: 'string',
  enum: ['private', 'internal', 'client'],
  description: 'internal (default): the team. client: also the client in their portal.',
};
const TASK_FIELDS = {
  title: { type: 'string' },
  description: { type: 'string' },
  status: { type: 'string', enum: ['todo', 'in_progress', 'blocked', 'done'] },
  priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
  due_date: { type: 'string', format: 'date', description: 'yyyy-mm-dd' },
};

function taskBody(args: Json): Json {
  const body: Json = {};
  for (const key of ['title', 'description', 'status', 'priority'] as const) {
    if (args[key] !== undefined) body[key] = args[key];
  }
  if (args.due_date !== undefined) body.dueDate = args.due_date;
  return body;
}

export const TOOLS: McpTool[] = [
  {
    name: 'list_clients',
    title: 'List clients',
    description: 'Clients of the agency that you can see, with their number of projects.',
    inputSchema: object({}),
    write: false,
    run: (actor) => listClients(actor),
  },
  {
    name: 'list_projects',
    title: 'List projects',
    description: 'Projects you can see, with their client. Start here to find a project id.',
    inputSchema: object({}),
    write: false,
    run: (actor) => listProjects(actor),
  },
  {
    name: 'search',
    title: 'Search',
    description: 'Full-text search over documents, tasks and comments you can see.',
    inputSchema: object({ query: { type: 'string' } }, ['query']),
    write: false,
    run: (actor, args) => search(actor, { q: str(args, 'query') }),
  },
  {
    name: 'list_pages',
    title: 'List documents',
    description: 'Documents in a project (id, parent, title, visibility). Read one with read_page.',
    inputSchema: object({ project_id: uuid('The project') }, ['project_id']),
    write: false,
    run: (actor, args) => listPages(actor, str(args, 'project_id')),
  },
  {
    name: 'read_page',
    title: 'Read a document',
    description: 'A document with its content as Markdown.',
    inputSchema: object({ page_id: uuid('The document') }, ['page_id']),
    write: false,
    run: (actor, args) => readPage(actor, str(args, 'page_id')),
  },
  {
    name: 'list_tasks',
    title: 'List tasks',
    description: 'Tasks in a project, with status, priority, assignee and due date.',
    inputSchema: object({ project_id: uuid('The project') }, ['project_id']),
    write: false,
    run: (actor, args) => listTasks(actor, str(args, 'project_id')),
  },
  {
    name: 'list_repositories',
    title: 'List linked repositories',
    description: 'GitHub repositories linked to a project.',
    inputSchema: object({ project_id: uuid('The project') }, ['project_id']),
    write: false,
    run: (actor, args) => listRepos(actor, str(args, 'project_id')),
  },
  {
    name: 'list_code_files',
    title: 'List code files',
    description:
      'Files in a linked repository at the default branch head. `query` filters paths by words.',
    inputSchema: object(
      {
        project_id: uuid('The project'),
        repo: { type: 'string', description: 'owner/name; defaults to the first linked repo' },
        query: { type: 'string' },
      },
      ['project_id'],
    ),
    write: false,
    run: (actor, args) =>
      listCodeFiles(actor, str(args, 'project_id'), {
        repo: opt(args, 'repo'),
        query: opt(args, 'query'),
      }),
  },
  {
    name: 'read_code',
    title: 'Read code',
    description:
      'Lines of a file in a linked repository at the default branch head, with a permalink. Up to 2000 lines per call.',
    inputSchema: object(
      {
        project_id: uuid('The project'),
        path: { type: 'string', description: 'File path in the repository' },
        repo: { type: 'string', description: 'owner/name; defaults to the first linked repo' },
        start_line: { type: 'integer', minimum: 1 },
        end_line: { type: 'integer', minimum: 1 },
      },
      ['project_id', 'path'],
    ),
    write: false,
    run: (actor, args) =>
      readCode(actor, str(args, 'project_id'), {
        path: str(args, 'path'),
        repo: opt(args, 'repo'),
        startLine: num(args, 'start_line'),
        endLine: num(args, 'end_line'),
      }),
  },
  {
    name: 'time_report',
    title: 'Time report',
    description:
      'Hours logged on a project, grouped by task or person. Needs access to everyone’s time on the project.',
    inputSchema: object(
      {
        project_id: uuid('The project'),
        from: { type: 'string', format: 'date' },
        to: { type: 'string', format: 'date', description: 'Inclusive' },
        group_by: { type: 'string', enum: ['task', 'user'] },
        billable_only: { type: 'boolean' },
      },
      ['project_id'],
    ),
    write: false,
    run: (actor, args) =>
      projectTime(actor, str(args, 'project_id'), {
        from: opt(args, 'from'),
        to: opt(args, 'to'),
        groupBy: opt(args, 'group_by'),
        billableOnly: args.billable_only === true,
      }),
  },
  {
    name: 'list_invoices',
    title: 'List invoices',
    description: 'Invoices, newest first. Owners and admins only. Amounts are in cents.',
    inputSchema: object({ status: { type: 'string', enum: ['draft', 'sent', 'paid', 'void'] } }),
    write: false,
    run: (actor, args) => listInvoicesFor(actor, opt(args, 'status')),
  },
  {
    name: 'get_invoice',
    title: 'Read an invoice',
    description: 'An invoice with its lines. Owners and admins only. Amounts are in cents.',
    inputSchema: object({ invoice_id: uuid('The invoice') }, ['invoice_id']),
    write: false,
    run: (actor, args) => readInvoice(actor, str(args, 'invoice_id')),
  },
  {
    name: 'create_page',
    title: 'Create a document',
    description: 'A new document in a project, from Markdown.',
    inputSchema: object(
      {
        project_id: uuid('The project'),
        title: { type: 'string' },
        markdown: { type: 'string' },
        parent_id: uuid('Optional parent document'),
        visibility: VISIBILITY,
      },
      ['project_id', 'title'],
    ),
    write: true,
    run: (actor, args) =>
      createPageFor(actor, str(args, 'project_id'), {
        title: args.title,
        markdown: args.markdown ?? '',
        parentId: args.parent_id ?? null,
        visibility: args.visibility ?? 'internal',
      }),
  },
  {
    name: 'update_page',
    title: 'Update a document',
    description:
      'Rename a document and/or replace its whole content with Markdown. Anyone with it open sees the change at once.',
    inputSchema: object(
      { page_id: uuid('The document'), title: { type: 'string' }, markdown: { type: 'string' } },
      ['page_id'],
    ),
    write: true,
    run: (actor, args) =>
      updatePageFor(actor, str(args, 'page_id'), { title: args.title, markdown: args.markdown }),
  },
  {
    name: 'create_task',
    title: 'Create a task',
    description: 'A new task in a project.',
    inputSchema: object({ project_id: uuid('The project'), ...TASK_FIELDS }, [
      'project_id',
      'title',
    ]),
    write: true,
    run: (actor, args) => createTaskFor(actor, str(args, 'project_id'), taskBody(args)),
  },
  {
    name: 'update_task',
    title: 'Update a task',
    description: 'Change a task’s title, description, status, priority or due date.',
    inputSchema: object({ task_id: uuid('The task'), ...TASK_FIELDS }, ['task_id']),
    write: true,
    run: (actor, args) => updateTaskFor(actor, str(args, 'task_id'), taskBody(args)),
  },
  {
    name: 'link_repository',
    title: 'Link a repository',
    description:
      'Link a GitHub repository to a project. With docs_sync, Markdown under docs_path becomes internal pages, updated on every push.',
    inputSchema: object(
      {
        project_id: uuid('The project'),
        repo: { type: 'string', description: 'owner/name or its GitHub link' },
        docs_path: { type: 'string', description: 'Default docs; empty for the whole repository' },
        docs_sync: { type: 'boolean', description: 'Default true' },
      },
      ['project_id', 'repo'],
    ),
    write: true,
    run: async (actor, args) => {
      const { link, message } = await linkRepoFor(
        actor,
        {
          projectId: args.project_id,
          repo: args.repo,
          docsPath: args.docs_path ?? 'docs',
          docsSync: args.docs_sync ?? true,
        },
        (task) => void task(),
      );
      return { ...repoView(link), message };
    },
  },
  {
    name: 'sync_docs',
    title: 'Sync docs now',
    description:
      'Mirror a linked repository’s docs folder into pages now. `repo_id` from list_repositories.',
    inputSchema: object({ repo_id: uuid('The linked repository') }, ['repo_id']),
    write: true,
    run: (actor, args) => syncRepoFor(actor, str(args, 'repo_id')),
  },
  {
    name: 'create_client',
    title: 'Create a client',
    description: 'A new client. Owners and admins only.',
    inputSchema: object(
      {
        name: { type: 'string' },
        contact_name: { type: 'string' },
        contact_email: { type: 'string', format: 'email' },
        website: { type: 'string' },
        description: { type: 'string' },
      },
      ['name'],
    ),
    write: true,
    run: (actor, args) =>
      createClientFor(actor, {
        name: args.name,
        contactName: args.contact_name ?? '',
        contactEmail: args.contact_email ?? '',
        website: args.website ?? '',
        description: args.description ?? '',
      }),
  },
  {
    name: 'create_project',
    title: 'Create a project',
    description: 'A new project for a client. Owners and admins only; you lead it.',
    inputSchema: object(
      {
        client_id: uuid('The client'),
        name: { type: 'string' },
        description: { type: 'string' },
      },
      ['client_id', 'name'],
    ),
    write: true,
    run: (actor, args) =>
      createProjectFor(actor, {
        clientId: args.client_id,
        name: args.name,
        description: args.description ?? '',
      }),
  },
];
