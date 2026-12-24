CREATE TABLE "removed_reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"item_title" text NOT NULL,
	"purchased" boolean NOT NULL,
	"removed_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "purchased_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "removed_reservations" ADD CONSTRAINT "removed_reservations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "removed_reservations" ADD CONSTRAINT "removed_reservations_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "removed_reservations_user_idx" ON "removed_reservations" USING btree ("user_id","removed_at");--> statement-breakpoint
CREATE INDEX "removed_reservations_owner_idx" ON "removed_reservations" USING btree ("owner_id");