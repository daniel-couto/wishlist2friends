CREATE TYPE "public"."availability" AS ENUM('in_stock', 'out_of_stock', 'preorder', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."offer_price_source" AS ENUM('store_api', 'json_ld', 'open_graph', 'html_meta', 'manual');--> statement-breakpoint
CREATE TYPE "public"."offer_status" AS ENUM('active', 'unmonitorable');--> statement-breakpoint
CREATE TABLE "offers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"product_id" uuid NOT NULL,
	"store_domain" text NOT NULL,
	"url" text NOT NULL,
	"price_cents" integer,
	"currency" text,
	"availability" "availability" NOT NULL,
	"price_source" "offer_price_source",
	"status" "offer_status" NOT NULL,
	"status_reason" text,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"last_checked_at" timestamp with time zone,
	"next_check_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "offers_url_unique" UNIQUE("url"),
	CONSTRAINT "offers_price_check" CHECK ("offers"."price_cents" is null or ("offers"."price_cents" >= 0 and "offers"."currency" is not null))
);
--> statement-breakpoint
CREATE TABLE "price_points" (
	"id" uuid PRIMARY KEY NOT NULL,
	"offer_id" uuid NOT NULL,
	"price_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"availability" "availability" NOT NULL,
	"source" "offer_price_source" NOT NULL,
	"captured_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"normalized_title" text NOT NULL,
	"brand" text,
	"normalized_brand" text,
	"gtin" text,
	"mpn" text,
	"image_url" text,
	"merged_into_id" uuid,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "products_gtin_unique" UNIQUE("gtin")
);
--> statement-breakpoint
CREATE TABLE "outbox" (
	"id" uuid PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD COLUMN "offer_id" uuid;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD COLUMN "match_method" text;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD COLUMN "match_confidence" real;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD COLUMN "price_alert_below_cents" integer;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD COLUMN "last_alerted_price_cents" integer;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_points" ADD CONSTRAINT "price_points_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_merged_into_id_products_id_fk" FOREIGN KEY ("merged_into_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "offers_product_idx" ON "offers" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "offers_due_idx" ON "offers" USING btree ("next_check_at") WHERE "offers"."status" = 'active';--> statement-breakpoint
CREATE INDEX "price_points_offer_idx" ON "price_points" USING btree ("offer_id","captured_at");--> statement-breakpoint
CREATE INDEX "products_brand_mpn_idx" ON "products" USING btree ("normalized_brand","mpn");--> statement-breakpoint
CREATE INDEX "products_title_trgm_idx" ON "products" USING gin ("normalized_title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "outbox_unpublished_idx" ON "outbox" USING btree ("occurred_at") WHERE "outbox"."published_at" is null;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "wishlist_items_offer_idx" ON "wishlist_items" USING btree ("offer_id");