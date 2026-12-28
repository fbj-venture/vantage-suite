CREATE TABLE "serving"."blockout" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_id" uuid NOT NULL,
	"from_date" date NOT NULL,
	"to_date" date NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "blockout_dates_ck" CHECK ("serving"."blockout"."to_date" >= "serving"."blockout"."from_date")
);
--> statement-breakpoint
ALTER TABLE "serving"."blockout" ADD CONSTRAINT "blockout_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "blockout_person_idx" ON "serving"."blockout" USING btree ("person_id","to_date");