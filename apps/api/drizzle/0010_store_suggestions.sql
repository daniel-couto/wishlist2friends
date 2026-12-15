CREATE TABLE "store_suggestions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"item_id" uuid NOT NULL,
	"wishlist_id" uuid NOT NULL,
	"suggested_by" uuid NOT NULL,
	"url" text NOT NULL,
	"host" text NOT NULL,
	"price_cents" integer,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "store_suggestions_price_check" CHECK ("store_suggestions"."price_cents" is null or "store_suggestions"."price_cents" between 0 and 1000000000)
);
--> statement-breakpoint
ALTER TABLE "wishlist_reports" ADD COLUMN "store_suggestion_id" uuid;--> statement-breakpoint
ALTER TABLE "store_suggestions" ADD CONSTRAINT "store_suggestions_item_id_wishlist_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."wishlist_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_suggestions" ADD CONSTRAINT "store_suggestions_wishlist_id_wishlists_id_fk" FOREIGN KEY ("wishlist_id") REFERENCES "public"."wishlists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_suggestions" ADD CONSTRAINT "store_suggestions_suggested_by_users_id_fk" FOREIGN KEY ("suggested_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "store_suggestions_wishlist_idx" ON "store_suggestions" USING btree ("wishlist_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "store_suggestions_item_url_unique" ON "store_suggestions" USING btree ("item_id","url");--> statement-breakpoint
ALTER TABLE "wishlist_reports" ADD CONSTRAINT "wishlist_reports_store_suggestion_id_store_suggestions_id_fk" FOREIGN KEY ("store_suggestion_id") REFERENCES "public"."store_suggestions"("id") ON DELETE cascade ON UPDATE no action;