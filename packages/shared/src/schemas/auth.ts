import { z } from 'zod';

/** Shared validation for the auth flows. Imported by server actions (never trust raw input). */

export const emailSchema = z.string().trim().toLowerCase().email();

export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters').max(200);

export const signupSchema = z.object({
  orgName: z.string().trim().min(1, 'Organization name is required').max(120),
  name: z.string().trim().min(1, 'Your name is required').max(120),
  email: emailSchema,
  password: passwordSchema,
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotSchema = z.object({ email: emailSchema });
export type ForgotInput = z.infer<typeof forgotSchema>;

export const resetSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});
export type ResetInput = z.infer<typeof resetSchema>;

export const inviteSchema = z.object({
  email: emailSchema,
  // Either a staff org invite (orgRole) or a project invite (projectId + memberRole).
  orgRole: z.enum(['admin', 'member']).optional(),
  projectId: z.string().uuid().optional(),
  memberRole: z.enum(['lead', 'member', 'client_guest']).optional(),
});
export type InviteInput = z.infer<typeof inviteSchema>;

export const acceptInviteSchema = z.object({
  token: z.string().min(1),
  name: z.string().trim().min(1, 'Your name is required').max(120),
  password: passwordSchema,
});
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(120),
  emailNotifications: z.boolean(),
});

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password.'),
    next: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, 'The new passwords don’t match.');
