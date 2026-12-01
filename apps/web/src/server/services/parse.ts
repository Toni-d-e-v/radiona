import 'server-only';
import type { z } from 'zod';
import { ApiError } from '@/lib/api-auth';

/** Validate API input with a shared zod schema, or fail with a readable 400. */
export function parseInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? `${issue.path.join('.')}: ` : '';
    throw new ApiError(400, `${where}${issue?.message ?? 'Invalid input'}`);
  }
  return parsed.data;
}
