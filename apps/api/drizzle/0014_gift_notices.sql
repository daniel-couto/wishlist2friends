CREATE TABLE "gift_notices" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"price_drops" boolean DEFAULT false NOT NULL,
	"price_drop_sent_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "gift_notices" ADD CONSTRAINT "gift_notices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;