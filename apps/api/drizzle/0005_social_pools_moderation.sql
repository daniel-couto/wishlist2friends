CREATE TYPE "public"."contribution_status" AS ENUM('declared', 'confirmed', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."payment_change_action" AS ENUM('set', 'removed');--> statement-breakpoint
CREATE TYPE "public"."pix_key_type" AS ENUM('random', 'email', 'phone', 'cpf', 'cnpj');--> statement-breakpoint
CREATE TYPE "public"."pool_status" AS ENUM('open', 'closed');--> statement-breakpoint
CREATE TYPE "public"."report_reason" AS ENUM('fraud', 'offensive', 'spam', 'other');--> statement-breakpoint
CREATE TABLE "payment_detail_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	"action" "payment_change_action" NOT NULL,
	"key_type" "pix_key_type" NOT NULL,
	"masked_key" text NOT NULL,
	"key_fingerprint" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_details" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"key_type" "pix_key_type" NOT NULL,
	"key" text NOT NULL,
	"beneficiary_name" text NOT NULL,
	"city" text NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"key_changed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "pool_contributions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"pool_id" uuid NOT NULL,
	"contributor_id" uuid,
	"amount_cents" integer NOT NULL,
	"message" text,
	"anonymous" boolean NOT NULL,
	"status" "contribution_status" NOT NULL,
	"declared_at" timestamp with time zone NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "pool_contributions_amount_positive" CHECK ("pool_contributions"."amount_cents" > 0)
);
--> statement-breakpoint
CREATE TABLE "pools" (
	"id" uuid PRIMARY KEY NOT NULL,
	"item_id" uuid NOT NULL,
	"wishlist_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"target_cents" integer NOT NULL,
	"status" "pool_status" NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pools_item_unique" UNIQUE("item_id"),
	CONSTRAINT "pools_target_positive" CHECK ("pools"."target_cents" > 0)
);
--> statement-breakpoint
CREATE TABLE "friend_invites" (
	"id" uuid PRIMARY KEY NOT NULL,
	"inviter_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_by" uuid,
	"accepted_at" timestamp with time zone,
	CONSTRAINT "friend_invites_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "friendships" (
	"user_a" uuid NOT NULL,
	"user_b" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "friendships_user_a_user_b_pk" PRIMARY KEY("user_a","user_b"),
	CONSTRAINT "friendships_ordered" CHECK ("friendships"."user_a" < "friendships"."user_b")
);
--> statement-breakpoint
CREATE TABLE "wishlist_reports" (
	"id" uuid PRIMARY KEY NOT NULL,
	"wishlist_id" uuid NOT NULL,
	"reporter_id" uuid,
	"reason" "report_reason" NOT NULL,
	"details" text,
	"created_at" timestamp with time zone NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "wishlists" ADD COLUMN "suspended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "wishlists" ADD COLUMN "suspension_reason" text;--> statement-breakpoint
ALTER TABLE "payment_detail_changes" ADD CONSTRAINT "payment_detail_changes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_details" ADD CONSTRAINT "payment_details_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_contributions" ADD CONSTRAINT "pool_contributions_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_contributions" ADD CONSTRAINT "pool_contributions_contributor_id_users_id_fk" FOREIGN KEY ("contributor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_item_id_wishlist_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."wishlist_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_wishlist_id_wishlists_id_fk" FOREIGN KEY ("wishlist_id") REFERENCES "public"."wishlists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_invites" ADD CONSTRAINT "friend_invites_inviter_id_users_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_invites" ADD CONSTRAINT "friend_invites_accepted_by_users_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_user_a_users_id_fk" FOREIGN KEY ("user_a") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_user_b_users_id_fk" FOREIGN KEY ("user_b") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wishlist_reports" ADD CONSTRAINT "wishlist_reports_wishlist_id_wishlists_id_fk" FOREIGN KEY ("wishlist_id") REFERENCES "public"."wishlists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wishlist_reports" ADD CONSTRAINT "wishlist_reports_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payment_detail_changes_user_idx" ON "payment_detail_changes" USING btree ("user_id","changed_at");--> statement-breakpoint
CREATE INDEX "pool_contributions_pool_idx" ON "pool_contributions" USING btree ("pool_id");--> statement-breakpoint
CREATE INDEX "pool_contributions_contributor_idx" ON "pool_contributions" USING btree ("contributor_id");--> statement-breakpoint
CREATE INDEX "pools_wishlist_idx" ON "pools" USING btree ("wishlist_id");--> statement-breakpoint
CREATE INDEX "friend_invites_inviter_idx" ON "friend_invites" USING btree ("inviter_id");--> statement-breakpoint
CREATE INDEX "friendships_user_b_idx" ON "friendships" USING btree ("user_b");--> statement-breakpoint
CREATE INDEX "wishlist_reports_open_idx" ON "wishlist_reports" USING btree ("created_at") WHERE "wishlist_reports"."resolved_at" is null;