CREATE TABLE "page_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_id" uuid NOT NULL,
	"project_repo_id" uuid NOT NULL,
	"path" text NOT NULL,
	"blob_sha" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "page_sources_page_id_unique" UNIQUE("page_id")
);
--> statement-breakpoint
CREATE TABLE "project_repos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"owner" text NOT NULL,
	"repo" text NOT NULL,
	"default_branch" text NOT NULL,
	"docs_path" text DEFAULT 'docs' NOT NULL,
	"docs_sync" boolean DEFAULT true NOT NULL,
	"webhook_secret" text NOT NULL,
	"webhook_id" text,
	"docs_root_page_id" uuid,
	"last_synced_sha" text,
	"last_synced_at" timestamp with time zone,
	"last_sync_error" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "org_settings" ADD COLUMN "github_token" text;--> statement-breakpoint
ALTER TABLE "org_settings" ADD COLUMN "github_login" text;--> statement-breakpoint
ALTER TABLE "page_sources" ADD CONSTRAINT "page_sources_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_sources" ADD CONSTRAINT "page_sources_project_repo_id_project_repos_id_fk" FOREIGN KEY ("project_repo_id") REFERENCES "public"."project_repos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_repos" ADD CONSTRAINT "project_repos_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_repos" ADD CONSTRAINT "project_repos_docs_root_page_id_pages_id_fk" FOREIGN KEY ("docs_root_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_repos" ADD CONSTRAINT "project_repos_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "page_sources_repo_path_idx" ON "page_sources" USING btree ("project_repo_id","path");--> statement-breakpoint
CREATE INDEX "project_repos_project_id_idx" ON "project_repos" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "project_repos_project_repo_idx" ON "project_repos" USING btree ("project_id","owner","repo");