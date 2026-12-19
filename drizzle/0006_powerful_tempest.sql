ALTER TABLE "people"."address" RENAME COLUMN "street1" TO "address1";--> statement-breakpoint
ALTER TABLE "people"."address" RENAME COLUMN "street2" TO "address2";--> statement-breakpoint
ALTER TABLE "people"."address" ADD COLUMN "address3" text;