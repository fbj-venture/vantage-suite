CREATE SCHEMA "calendar";
--> statement-breakpoint
CREATE TABLE "calendar"."event" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "serving"."service" ADD COLUMN "event_id" uuid NOT NULL;--> statement-breakpoint
CREATE INDEX "event_starts_at_idx" ON "calendar"."event" USING btree ("starts_at");--> statement-breakpoint
ALTER TABLE "serving"."service" ADD CONSTRAINT "service_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "calendar"."event"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."service" ADD CONSTRAINT "service_eventId_unique" UNIQUE("event_id");