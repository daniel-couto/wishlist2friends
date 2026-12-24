CREATE TABLE "gift_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid,
	"item_title" text NOT NULL,
	"from_user_id" uuid NOT NULL,
	"to_user_id" uuid NOT NULL,
	"message" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"delivered_at" timestamp with time zone,
	CONSTRAINT "gift_notes_item_from_unique" UNIQUE("item_id","from_user_id"),
	CONSTRAINT "gift_notes_message_check" CHECK (char_length("gift_notes"."message") between 1 and 300)
);
--> statement-breakpoint
ALTER TABLE "gift_notes" ADD CONSTRAINT "gift_notes_item_id_wishlist_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."wishlist_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_notes" ADD CONSTRAINT "gift_notes_from_user_id_users_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_notes" ADD CONSTRAINT "gift_notes_to_user_id_users_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gift_notes_from_idx" ON "gift_notes" USING btree ("from_user_id");--> statement-breakpoint
CREATE INDEX "gift_notes_to_idx" ON "gift_notes" USING btree ("to_user_id");