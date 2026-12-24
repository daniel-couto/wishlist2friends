ALTER TABLE "gift_notices" ADD COLUMN "weekly_wish" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "gift_notices" ADD COLUMN "weekly_wish_sent_at" timestamp with time zone;