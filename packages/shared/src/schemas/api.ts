import { z } from 'zod';
import { clientSchema, projectSchema, taskPrioritySchema, taskStatusSchema } from './workspace';

/**
 * Personal API tokens and the `/api/v1` + MCP surface (build-plan Phase 12). The
 * same schemas validate REST bodies and MCP tool arguments, so the two can't drift.
 */

export const API_TOKEN_PREFIX = 'rdn_';
export const apiTokenScopeSchema = z.enum(['read', 'write']);
export type ApiTokenScope = z.infer<typeof apiTokenScopeSchema>;

export const createApiTokenSchema = z.object({
  name: z.string().trim().min(1, 'Give the token a name').max(80),
  scope: apiTokenScopeSchema.default('write'),
  /** Days until it stops working; empty means never. */
  expiresInDays: z.coerce.number().int().min(1).max(3650).optional(),
});
export type CreateApiTokenInput = z.infer<typeof createApiTokenSchema>;

/** Markdown documents in and out. 1 MB is far beyond any real page. */
const markdown = z.string().max(1_000_000, 'That document is too large');
const visibility = z.enum(['private', 'internal', 'client', 'public']);

export const apiCreatePageSchema = z.object({
  title: z.string().trim().min(1).max(200),
  markdown: markdown.default(''),
  parentId: z.string().uuid().nullish(),
  /** New pages are internal unless asked otherwise; sharing rules still apply. */
  visibility: visibility.exclude(['public']).default('internal'),
});
export type ApiCreatePageInput = z.infer<typeof apiCreatePageSchema>;

export const apiUpdatePageSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    markdown: markdown.optional(),
  })
  .refine((v) => v.title !== undefined || v.markdown !== undefined, {
    message: 'Send a title, markdown, or both',
  });
export type ApiUpdatePageInput = z.infer<typeof apiUpdatePageSchema>;

export const apiCreateTaskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(5000).optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: z.string().date().optional(),
});
export type ApiCreateTaskInput = z.infer<typeof apiCreateTaskSchema>;

export const apiUpdateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(5000).nullish(),
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    dueDate: z.string().date().nullish(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to change' });
export type ApiUpdateTaskInput = z.infer<typeof apiUpdateTaskSchema>;

export const apiCreateClientSchema = clientSchema.pick({
  name: true,
  contactName: true,
  contactEmail: true,
  description: true,
  website: true,
});
export type ApiCreateClientInput = z.infer<typeof apiCreateClientSchema>;

export const apiCreateProjectSchema = projectSchema.extend({ clientId: z.string().uuid() });
export type ApiCreateProjectInput = z.infer<typeof apiCreateProjectSchema>;

export const apiSearchSchema = z.object({ q: z.string().trim().min(1).max(200) });
