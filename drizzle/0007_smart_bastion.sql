CREATE TABLE "people"."recent_person" (
	"user_id" text NOT NULL,
	"person_id" uuid NOT NULL,
	"selected_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recent_person_user_id_person_id_pk" PRIMARY KEY("user_id","person_id")
);
--> statement-breakpoint
ALTER TABLE "people"."recent_person" ADD CONSTRAINT "recent_person_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people"."recent_person" ADD CONSTRAINT "recent_person_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "people"."person"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recent_person_user_time_idx" ON "people"."recent_person" USING btree ("user_id","selected_at");