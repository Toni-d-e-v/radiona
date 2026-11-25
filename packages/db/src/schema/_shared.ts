import { customType, timestamp } from 'drizzle-orm/pg-core';

/**
 * Case-insensitive text, backed by the Postgres `citext` extension (enabled by
 * the `0000_enable_extensions` migration). Used for email columns so lookups
 * and uniqueness are case-insensitive per `build-plan.md` §4.
 */
export const citext = customType<{ data: string }>({
  dataType() {
    return 'citext';
  },
});

/** `created_at` / `updated_at`, UTC (timestamptz), defaulting to now. */
export const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};

/** Soft-delete marker, present only on tables the spec marks archivable. */
export const archivedAt = timestamp('archived_at', { withTimezone: true });
