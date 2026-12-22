CREATE TABLE "people"."household_member" (
	"person_id" uuid NOT NULL,
	"household_id" uuid NOT NULL,
	"is_main" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "household_member_person_id_household_id_pk" PRIMARY KEY("person_id","household_id")
);
--> statement-breakpoint
-- Everyone who is in a household today becomes a member of it, and it is their main household. This runs before the old column is dropped.
INSERT INTO "people"."household_member" ("person_id", "household_id", "is_main", "created_at", "created_by", "updated_at", "updated_by")
SELECT "id", "household_id", true, now(), 'migration', now(), 'migration' FROM "people"."person" WHERE "household_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "people"."person" DROP CONSTRAINT "person_household_id_household_id_fk";
--> statement-breakpoint
DROP INDEX "people"."person_household_idx";--> statement-breakpoint
ALTER TABLE "people"."household_member" ADD CONSTRAINT "household_member_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people"."household_member" ADD CONSTRAINT "household_member_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "people"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "household_member_household_idx" ON "people"."household_member" USING btree ("household_id");--> statement-breakpoint
CREATE UNIQUE INDEX "household_member_one_main_uq" ON "people"."household_member" USING btree ("person_id") WHERE "people"."household_member"."is_main";--> statement-breakpoint
ALTER TABLE "people"."person" DROP COLUMN "household_id";