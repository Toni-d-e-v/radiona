ALTER TABLE "organizations" ADD COLUMN "default_rate_cents" integer;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "rate_cents" integer;