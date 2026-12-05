CREATE TYPE "public"."price_source" AS ENUM('store_api', 'json_ld', 'open_graph', 'html_meta', 'manual');--> statement-breakpoint
CREATE TYPE "public"."item_priority" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."wishlist_visibility" AS ENUM('private', 'friends', 'link');--> statement-breakpoint
CREATE TABLE "reservations" (
	"item_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "reservations_item_id_user_id_pk" PRIMARY KEY("item_id","user_id"),
	CONSTRAINT "reservations_quantity_check" CHECK ("reservations"."quantity" between 1 and 99)
);
--> statement-breakpoint
CREATE TABLE "wishlist_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"wishlist_id" uuid NOT NULL,
	"title" text NOT NULL,
	"url" text,
	"store_domain" text,
	"image_url" text,
	"price_cents" integer,
	"currency" text,
	"price_source" "price_source",
	"price_captured_at" timestamp with time zone,
	"brand" text,
	"gtin" text,
	"mpn" text,
	"sku" text,
	"priority" "item_priority" NOT NULL,
	"desired_quantity" integer NOT NULL,
	"note" text,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "wishlist_items_quantity_check" CHECK ("wishlist_items"."desired_quantity" between 1 and 99),
	CONSTRAINT "wishlist_items_price_check" CHECK ("wishlist_items"."price_cents" is null or ("wishlist_items"."price_cents" >= 0 and "wishlist_items"."currency" is not null))
);
--> statement-breakpoint
CREATE TABLE "wishlists" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"visibility" "wishlist_visibility" NOT NULL,
	"share_token" text,
	"allow_indexing" boolean DEFAULT false NOT NULL,
	"reveal_reservations_to_owner" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "wishlists_share_token_unique" UNIQUE("share_token")
);
--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_item_id_wishlist_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."wishlist_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_wishlist_id_wishlists_id_fk" FOREIGN KEY ("wishlist_id") REFERENCES "public"."wishlists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wishlists" ADD CONSTRAINT "wishlists_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reservations_user_idx" ON "reservations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "wishlist_items_wishlist_idx" ON "wishlist_items" USING btree ("wishlist_id","position");--> statement-breakpoint
CREATE INDEX "wishlists_owner_idx" ON "wishlists" USING btree ("owner_id");