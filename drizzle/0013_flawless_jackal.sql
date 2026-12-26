CREATE SCHEMA "serving";
--> statement-breakpoint
CREATE TABLE "serving"."sermon_series" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"series_image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "serving"."service" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"template_id" uuid,
	"title" text NOT NULL,
	"notes" text,
	"sermon_title" text,
	"sermon_series_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "serving"."service_team" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"service_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"leader_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "serving"."service_team_person" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"team_role_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "service_team_person_role_person_uq" UNIQUE("team_role_id","person_id"),
	CONSTRAINT "service_team_person_id_team_uq" UNIQUE("id","team_id")
);
--> statement-breakpoint
CREATE TABLE "serving"."service_team_role" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"team_id" uuid NOT NULL,
	"source_role_id" uuid,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "service_team_role_id_team_uq" UNIQUE("id","team_id"),
	CONSTRAINT "service_team_role_team_source_uq" UNIQUE("team_id","source_role_id")
);
--> statement-breakpoint
CREATE TABLE "serving"."team" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"template_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"leader_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "serving"."team_person" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"team_role_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "team_person_role_person_uq" UNIQUE("team_role_id","person_id"),
	CONSTRAINT "team_person_id_team_uq" UNIQUE("id","team_id")
);
--> statement-breakpoint
CREATE TABLE "serving"."team_role" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"team_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "team_role_id_team_uq" UNIQUE("id","team_id")
);
--> statement-breakpoint
CREATE TABLE "serving"."template" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"title" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "serving"."service" ADD CONSTRAINT "service_template_id_template_id_fk" FOREIGN KEY ("template_id") REFERENCES "serving"."template"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."service" ADD CONSTRAINT "service_sermon_series_id_sermon_series_id_fk" FOREIGN KEY ("sermon_series_id") REFERENCES "serving"."sermon_series"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."service_team" ADD CONSTRAINT "service_team_service_id_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "serving"."service"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."service_team" ADD CONSTRAINT "service_team_leader_fk" FOREIGN KEY ("leader_id","id") REFERENCES "serving"."service_team_person"("id","team_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."service_team_person" ADD CONSTRAINT "service_team_person_team_id_service_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "serving"."service_team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."service_team_person" ADD CONSTRAINT "service_team_person_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."service_team_person" ADD CONSTRAINT "service_team_person_role_fk" FOREIGN KEY ("team_role_id","team_id") REFERENCES "serving"."service_team_role"("id","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."service_team_role" ADD CONSTRAINT "service_team_role_team_id_service_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "serving"."service_team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."service_team_role" ADD CONSTRAINT "service_team_role_source_role_id_team_role_id_fk" FOREIGN KEY ("source_role_id") REFERENCES "serving"."team_role"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."team" ADD CONSTRAINT "team_template_id_template_id_fk" FOREIGN KEY ("template_id") REFERENCES "serving"."template"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."team" ADD CONSTRAINT "team_leader_fk" FOREIGN KEY ("leader_id","id") REFERENCES "serving"."team_person"("id","team_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."team_person" ADD CONSTRAINT "team_person_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "serving"."team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."team_person" ADD CONSTRAINT "team_person_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."team_person" ADD CONSTRAINT "team_person_role_fk" FOREIGN KEY ("team_role_id","team_id") REFERENCES "serving"."team_role"("id","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."team_role" ADD CONSTRAINT "team_role_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "serving"."team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "service_sermon_series_idx" ON "serving"."service" USING btree ("sermon_series_id");--> statement-breakpoint
CREATE INDEX "service_template_idx" ON "serving"."service" USING btree ("template_id");--> statement-breakpoint
CREATE INDEX "service_team_person_team_idx" ON "serving"."service_team_person" USING btree ("team_id");--> statement-breakpoint
CREATE INDEX "service_team_person_person_idx" ON "serving"."service_team_person" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "service_team_role_team_idx" ON "serving"."service_team_role" USING btree ("team_id");--> statement-breakpoint
CREATE INDEX "service_team_role_source_idx" ON "serving"."service_team_role" USING btree ("source_role_id");--> statement-breakpoint
CREATE INDEX "team_template_idx" ON "serving"."team" USING btree ("template_id");--> statement-breakpoint
CREATE INDEX "team_person_team_idx" ON "serving"."team_person" USING btree ("team_id");--> statement-breakpoint
CREATE INDEX "team_person_person_idx" ON "serving"."team_person" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "team_role_team_idx" ON "serving"."team_role" USING btree ("team_id");