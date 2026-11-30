ALTER TABLE "org_settings" ADD COLUMN "storage_driver" text;--> statement-breakpoint
ALTER TABLE "org_settings" ADD COLUMN "s3_endpoint" text;--> statement-breakpoint
ALTER TABLE "org_settings" ADD COLUMN "s3_region" text;--> statement-breakpoint
ALTER TABLE "org_settings" ADD COLUMN "s3_bucket" text;--> statement-breakpoint
ALTER TABLE "org_settings" ADD COLUMN "s3_access_key" text;--> statement-breakpoint
ALTER TABLE "org_settings" ADD COLUMN "s3_secret_key" text;--> statement-breakpoint
ALTER TABLE "invoice_line_items" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "tax_percent" numeric(5, 2);