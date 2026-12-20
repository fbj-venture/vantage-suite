ALTER TABLE "people"."recent_person" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "people"."recent_person" ADD COLUMN "created_by" text;--> statement-breakpoint
ALTER TABLE "people"."recent_person" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "people"."recent_person" ADD COLUMN "updated_by" text;--> statement-breakpoint
-- Rows saved before the audit columns existed have no author: mark them as written by this migration, then make the columns required.
UPDATE "people"."recent_person" SET "created_by" = 'migration', "updated_by" = 'migration';--> statement-breakpoint
ALTER TABLE "people"."recent_person" ALTER COLUMN "created_by" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "people"."recent_person" ALTER COLUMN "updated_by" SET NOT NULL;
