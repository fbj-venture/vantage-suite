CREATE SCHEMA "people";
--> statement-breakpoint
CREATE TYPE "people"."gender" AS ENUM('male', 'female');--> statement-breakpoint
CREATE TYPE "people"."marital_status" AS ENUM('single', 'married', 'divorced', 'widowed');--> statement-breakpoint
CREATE TABLE "people"."address" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_id" uuid NOT NULL,
	"label" text NOT NULL,
	"street1" text,
	"street2" text,
	"city" text,
	"province" text,
	"postal_code" text,
	"country_code" text DEFAULT 'ZA',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "people"."email" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_id" uuid NOT NULL,
	"label" text NOT NULL,
	"address" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "people"."household" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"planning_center_id" integer NOT NULL,
	"name" text NOT NULL,
	"primary_contact_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "household_planningCenterId_unique" UNIQUE("planning_center_id")
);
--> statement-breakpoint
CREATE TABLE "people"."person" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"planning_center_id" integer NOT NULL,
	"prefix" text,
	"first_name" text,
	"nickname" text,
	"middle_name" text,
	"last_name" text,
	"birth_year" smallint,
	"birth_month" smallint,
	"birth_day" smallint,
	"anniversary" date,
	"gender" "people"."gender",
	"marital_status" "people"."marital_status",
	"is_child" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_attendee" boolean DEFAULT false NOT NULL,
	"medical_notes" text,
	"phone" text,
	"email" text,
	"household_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "person_planningCenterId_unique" UNIQUE("planning_center_id"),
	CONSTRAINT "person_has_a_name" CHECK ("people"."person"."first_name" is not null or "people"."person"."last_name" is not null or "people"."person"."nickname" is not null),
	CONSTRAINT "person_birth_month_range" CHECK ("people"."person"."birth_month" between 1 and 12),
	CONSTRAINT "person_birth_day_range" CHECK ("people"."person"."birth_day" between 1 and 31),
	CONSTRAINT "person_birth_parts_together" CHECK (("people"."person"."birth_month" is null) = ("people"."person"."birth_day" is null) and ("people"."person"."birth_year" is null or "people"."person"."birth_month" is not null))
);
--> statement-breakpoint
CREATE TABLE "people"."phone" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_id" uuid NOT NULL,
	"label" text NOT NULL,
	"number" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "people"."address" ADD CONSTRAINT "address_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people"."email" ADD CONSTRAINT "email_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people"."person" ADD CONSTRAINT "person_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "people"."household"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people"."phone" ADD CONSTRAINT "phone_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "address_person_idx" ON "people"."address" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "email_person_idx" ON "people"."email" USING btree ("person_id");--> statement-breakpoint
CREATE UNIQUE INDEX "email_person_address_uq" ON "people"."email" USING btree ("person_id","address");--> statement-breakpoint
CREATE INDEX "person_household_idx" ON "people"."person" USING btree ("household_id");--> statement-breakpoint
CREATE INDEX "person_last_first_idx" ON "people"."person" USING btree ("last_name","first_name");--> statement-breakpoint
CREATE INDEX "phone_person_idx" ON "people"."phone" USING btree ("person_id");--> statement-breakpoint
CREATE UNIQUE INDEX "phone_person_number_uq" ON "people"."phone" USING btree ("person_id","number");