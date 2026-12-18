ALTER TABLE "auth"."user_permissions" ADD COLUMN "serving" "people_permissions"[];--> statement-breakpoint
ALTER TABLE "auth"."user_permissions" ADD COLUMN "groups" "people_permissions"[];--> statement-breakpoint
ALTER TABLE "auth"."user_permissions" ADD COLUMN "shepherding" "people_permissions"[];--> statement-breakpoint
ALTER TABLE "auth"."user_permissions" ADD COLUMN "calendar" "people_permissions"[];