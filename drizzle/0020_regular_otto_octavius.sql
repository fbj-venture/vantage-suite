CREATE TYPE "serving"."item_behaviour" AS ENUM('text', 'song');--> statement-breakpoint
CREATE TABLE "serving"."item_kind" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"name" text NOT NULL,
	"behaviour" "serving"."item_behaviour" NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "serving"."order_item" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"service_id" uuid NOT NULL,
	"kind_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"text" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "serving"."order_item_song" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"item_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	CONSTRAINT "order_item_song_uq" UNIQUE("item_id","song_id")
);
--> statement-breakpoint
CREATE TABLE "serving"."song" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"title" text NOT NULL,
	"author" text,
	"url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "serving"."service" ADD COLUMN "song_list_url" text;--> statement-breakpoint
ALTER TABLE "serving"."order_item" ADD CONSTRAINT "order_item_service_id_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "serving"."service"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."order_item" ADD CONSTRAINT "order_item_kind_id_item_kind_id_fk" FOREIGN KEY ("kind_id") REFERENCES "serving"."item_kind"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."order_item_song" ADD CONSTRAINT "order_item_song_item_id_order_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "serving"."order_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "serving"."order_item_song" ADD CONSTRAINT "order_item_song_song_id_song_id_fk" FOREIGN KEY ("song_id") REFERENCES "serving"."song"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "item_kind_name_uq" ON "serving"."item_kind" USING btree (lower("name"));--> statement-breakpoint
CREATE INDEX "order_item_service_idx" ON "serving"."order_item" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "order_item_kind_idx" ON "serving"."order_item" USING btree ("kind_id");--> statement-breakpoint
CREATE INDEX "order_item_song_song_idx" ON "serving"."order_item_song" USING btree ("song_id");--> statement-breakpoint
CREATE UNIQUE INDEX "song_title_author_uq" ON "serving"."song" USING btree (lower("title"),lower(coalesce("author", '')));--> statement-breakpoint
-- The first two kinds of item. Schedulers add others in the app.
INSERT INTO "serving"."item_kind" ("name", "behaviour", "position", "created_by", "updated_by")
VALUES ('Notices', 'text', 0, 'system', 'system'), ('Songs', 'song', 1, 'system', 'system');
