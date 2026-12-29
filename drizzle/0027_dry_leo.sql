CREATE TABLE "serving"."behalf_reply" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"assignment_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"person_name" text NOT NULL,
	"service_title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"team" text NOT NULL,
	"role" text NOT NULL,
	"reply" "serving"."reply" NOT NULL,
	"decline_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "behalf_reply_person_idx" ON "serving"."behalf_reply" USING btree ("person_id","created_at");