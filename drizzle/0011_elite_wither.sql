CREATE TABLE "auth"."user_person" (
	"user_id" text PRIMARY KEY NOT NULL,
	"person_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	CONSTRAINT "user_person_personId_unique" UNIQUE("person_id")
);
--> statement-breakpoint
ALTER TABLE "auth"."user_person" ADD CONSTRAINT "user_person_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."user_person" ADD CONSTRAINT "user_person_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;