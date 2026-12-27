CREATE TYPE "serving"."reply" AS ENUM('accepted', 'declined');--> statement-breakpoint
CREATE TABLE "serving"."notification" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"service_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"address" text NOT NULL,
	"token_hash" text,
	"expires_at" timestamp with time zone,
	"used_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "notification_tokenHash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "serving"."notification_item" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"notification_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"team" text NOT NULL,
	"role" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "serving"."service_team_person" ADD COLUMN "reply" "serving"."reply";--> statement-breakpoint
ALTER TABLE "serving"."service_team_person" ADD COLUMN "replied_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "serving"."service_team_person" ADD COLUMN "replied_by" text;--> statement-breakpoint
ALTER TABLE "serving"."notification" ADD CONSTRAINT "notification_service_id_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "serving"."service"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."notification" ADD CONSTRAINT "notification_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."notification_item" ADD CONSTRAINT "notification_item_notification_id_notification_id_fk" FOREIGN KEY ("notification_id") REFERENCES "serving"."notification"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."notification_item" ADD CONSTRAINT "notification_item_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notification_service_idx" ON "serving"."notification" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "notification_item_notification_idx" ON "serving"."notification_item" USING btree ("notification_id");