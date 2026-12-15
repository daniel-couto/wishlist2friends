CREATE TYPE "public"."feedback_kind" AS ENUM('bug', 'idea', 'praise', 'other');--> statement-breakpoint
CREATE TYPE "public"."feedback_platform" AS ENUM('web', 'android');--> statement-breakpoint
CREATE TYPE "public"."feedback_status" AS ENUM('new', 'read', 'planned', 'done', 'dismissed');--> statement-breakpoint
CREATE TABLE "feedback" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"kind" "feedback_kind" NOT NULL,
	"message" text NOT NULL,
	"page" text,
	"platform" "feedback_platform" NOT NULL,
	"app_version" text,
	"allow_contact" boolean DEFAULT false NOT NULL,
	"status" "feedback_status" DEFAULT 'new' NOT NULL,
	"admin_note" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "feedback_message_length_check" CHECK (char_length("feedback"."message") between 1 and 2000)
);
--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feedback_status_created_idx" ON "feedback" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "feedback_user_idx" ON "feedback" USING btree ("user_id");