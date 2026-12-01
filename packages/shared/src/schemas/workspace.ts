import { z } from 'zod';

/** Validation for client/project/member mutations. */

export const clientSchema = z.object({
  name: z.string().trim().min(1, 'Client name is required').max(120),
  contactName: z.string().trim().max(120).optional().or(z.literal('')),
  contactEmail: z.string().trim().email().optional().or(z.literal('')),
  notes: z.string().trim().max(5000).optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  contactPhone: z.string().trim().max(40).optional().or(z.literal('')),
  website: z
    .string()
    .trim()
    .max(200)
    // "acme.com" is what people type; store a link that works.
    .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
    .refine(
      (v) => !v || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v),
      'Enter a web address like acme.com',
    )
    .optional(),
  address: z.string().trim().max(500).optional().or(z.literal('')),
  taxId: z.string().trim().max(40).optional().or(z.literal('')),
});
export type ClientInput = z.infer<typeof clientSchema>;

export const projectStatusSchema = z.enum(['active', 'on_hold', 'completed', 'archived']);

export const projectSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(120),
  description: z.string().trim().max(5000).optional().or(z.literal('')),
  status: projectStatusSchema.default('active'),
});
export type ProjectInput = z.infer<typeof projectSchema>;

export const memberRoleSchema = z.enum(['lead', 'member', 'client_guest']);

export const addMemberSchema = z.object({
  projectId: z.string().uuid(),
  userId: z.string().uuid(),
  role: memberRoleSchema,
});
export type AddMemberInput = z.infer<typeof addMemberSchema>;

/** Publish settings for a public page. */
export const publishSchema = z.object({
  pageId: z.string().uuid(),
  password: z
    .string()
    .min(4, 'Password must be at least 4 characters')
    .max(200)
    .optional()
    .or(z.literal('')),
  // ISO date (yyyy-mm-dd) or empty for no expiry.
  expiresAt: z.string().date('Enter a valid expiry date.').optional().or(z.literal('')),
  /** A blank password keeps the current one; removing it must be explicit. */
  removePassword: z.boolean().default(false),
});
export type PublishInput = z.infer<typeof publishSchema>;

/** Drag-and-drop move in the project page tree. */
export const reorderPageSchema = z.object({
  pageId: z.string().uuid(),
  parentId: z.string().uuid().nullable(),
  beforeId: z.string().uuid().nullable(),
});
export type ReorderPageInput = z.infer<typeof reorderPageSchema>;

/** Password entry on a locked public page. */
export const publicUnlockSchema = z.object({
  slug: z.string().min(1),
  password: z.string().min(1),
});

// --- tasks -------------------------------------------------------------------

export const taskStatusSchema = z.enum(['todo', 'in_progress', 'blocked', 'done']);
export const taskPrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);

export const createTaskSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().trim().min(1, 'Title is required').max(200),
});

/**
 * Board drag: a status change plus the position it landed in. `beforeTaskId` is
 * the card it was dropped above, or null for the end of the column.
 */
export const reorderTaskSchema = z.object({
  taskId: z.string().uuid(),
  status: taskStatusSchema,
  beforeTaskId: z.string().uuid().nullish(),
});

/**
 * Single-field inline edit from the task grid. Unlike `updateTaskSchema` this is
 * a true patch: an absent key means "leave it alone", so editing one cell can
 * never blank out a field the user didn't touch.
 */
export const patchTaskSchema = z
  .object({
    taskId: z.string().uuid(),
    title: z.string().trim().min(1, 'Title is required').max(200).optional(),
    description: z.string().trim().max(5000).nullish(),
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    // Empty string clears the field; absent leaves it unchanged.
    assigneeId: z.union([z.string().uuid(), z.literal('')]).optional(),
    dueDate: z.union([z.string().date(), z.literal('')]).optional(),
    clientVisible: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 1, { message: 'Nothing to change' });

// --- project templates -------------------------------------------------------

const visibilitySchema = z.enum(['private', 'internal', 'client', 'public']);

export interface TemplatePage {
  title: string;
  icon: string | null;
  visibility: z.infer<typeof visibilitySchema>;
  /** BlockNote snapshot + plaintext. Absent on templates saved before content was captured. */
  content?: unknown;
  contentText?: string | null;
  children: TemplatePage[];
}

export const templatePageSchema: z.ZodType<TemplatePage> = z.lazy(() =>
  z.object({
    title: z.string(),
    icon: z.string().nullable(),
    visibility: visibilitySchema,
    content: z.unknown().optional(),
    contentText: z.string().nullable().optional(),
    children: z.array(templatePageSchema),
  }),
);

export const templateTaskSchema = z.object({
  title: z.string(),
  description: z.string().nullable(),
  priority: taskPrioritySchema,
  clientVisible: z.boolean(),
});

export const templateStructureSchema = z.object({
  pages: z.array(templatePageSchema),
  tasks: z.array(templateTaskSchema),
});
export type TemplateStructure = z.infer<typeof templateStructureSchema>;

export const saveTemplateSchema = z.object({
  projectId: z.string().uuid(),
  name: z.string().trim().min(1, 'Template name is required').max(120),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const createFromTemplateSchema = z.object({
  clientId: z.string().uuid(),
  /** A saved template's id, or a built-in starter such as `starter-website`. */
  templateId: z
    .string()
    .uuid()
    .or(z.string().regex(/^starter-[a-z-]+$/)),
  name: z.string().trim().min(1, 'Project name is required').max(120),
});

/** Files that can become a document. */
export const IMPORT_EXTENSIONS = ['md', 'markdown', 'mdx', 'txt'] as const;
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;

export const importPageSchema = z.object({
  projectId: z.string().uuid(),
  fileName: z
    .string()
    .trim()
    .min(1, 'Choose a file.')
    .max(255)
    .refine(
      (name) => new RegExp(`\\.(${IMPORT_EXTENSIONS.join('|')})$`, 'i').test(name),
      'Import a .md, .mdx or .txt file.',
    ),
  size: z.number().max(IMPORT_MAX_BYTES, 'That file is over 2 MB.'),
});

/** What a project member may do: see MemberGrants. Checkboxes arrive as 'on' or absent. */
export const memberGrantsSchema = z.object({
  projectId: z.string().uuid(),
  userId: z.string().uuid(),
  edit: z.boolean(),
  share: z.boolean(),
  delete: z.boolean(),
  seeTime: z.boolean(),
  invite: z.boolean(),
});

/** Assigning a team member to a whole client (all of its projects, now and later). */
export const clientMemberSchema = z.object({
  clientId: z.string().uuid(),
  userId: z.string().uuid('Choose someone'),
  role: z.enum(['lead', 'member']).default('member'),
});
