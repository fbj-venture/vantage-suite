CREATE TYPE "serving"."frequency" AS ENUM('once', 'fixed', 'repeating');--> statement-breakpoint
CREATE TYPE "serving"."repeat_unit" AS ENUM('week', 'month');--> statement-breakpoint
ALTER TABLE "calendar"."event" ADD COLUMN "ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "serving"."service_team" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "serving"."template" ADD COLUMN "frequency" "serving"."frequency" DEFAULT 'repeating' NOT NULL;--> statement-breakpoint
ALTER TABLE "serving"."template" ADD COLUMN "repeat_every" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "serving"."template" ADD COLUMN "repeat_unit" "serving"."repeat_unit" DEFAULT 'week' NOT NULL;--> statement-breakpoint
ALTER TABLE "serving"."template" ADD COLUMN "occurrences" integer;--> statement-breakpoint
ALTER TABLE "serving"."template" ADD COLUMN "start_time" time;--> statement-breakpoint
ALTER TABLE "serving"."template" ADD COLUMN "end_time" time;