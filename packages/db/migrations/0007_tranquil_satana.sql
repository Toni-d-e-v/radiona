ALTER TABLE "project_members" ADD COLUMN "can_edit" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "project_members" ADD COLUMN "can_share" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "project_members" ADD COLUMN "can_delete" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "project_members" ADD COLUMN "can_see_time" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "project_members" ADD COLUMN "can_invite" boolean DEFAULT false NOT NULL;