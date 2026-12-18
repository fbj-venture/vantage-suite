CREATE TYPE "public"."calendar_permissions" AS ENUM('viewer', 'all');--> statement-breakpoint
CREATE TYPE "public"."groups_permissions" AS ENUM('viewer', 'all');--> statement-breakpoint
CREATE TYPE "public"."serving_permissions" AS ENUM('viewer', 'scheduler', 'all');--> statement-breakpoint
CREATE TYPE "public"."shepherding_permissions" AS ENUM('viewer', 'all');--> statement-breakpoint
ALTER TYPE "public"."people_permissions" ADD VALUE 'all';--> statement-breakpoint
ALTER TABLE "auth"."user_permissions" ALTER COLUMN "serving" SET DATA TYPE "public"."serving_permissions"[] USING "serving"::text::"public"."serving_permissions"[];--> statement-breakpoint
ALTER TABLE "auth"."user_permissions" ALTER COLUMN "groups" SET DATA TYPE "public"."groups_permissions"[] USING "groups"::text::"public"."groups_permissions"[];--> statement-breakpoint
ALTER TABLE "auth"."user_permissions" ALTER COLUMN "shepherding" SET DATA TYPE "public"."shepherding_permissions"[] USING "shepherding"::text::"public"."shepherding_permissions"[];--> statement-breakpoint
ALTER TABLE "auth"."user_permissions" ALTER COLUMN "calendar" SET DATA TYPE "public"."calendar_permissions"[] USING "calendar"::text::"public"."calendar_permissions"[];