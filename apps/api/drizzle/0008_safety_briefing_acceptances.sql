CREATE TYPE "public"."safety_briefing_role" AS ENUM('owner', 'contributor');--> statement-breakpoint
CREATE TABLE "safety_briefing_acceptances" (
	"user_id" uuid NOT NULL,
	"role" "safety_briefing_role" NOT NULL,
	"version" text NOT NULL,
	"accepted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "safety_briefing_acceptances_user_id_role_version_pk" PRIMARY KEY("user_id","role","version")
);
--> statement-breakpoint
ALTER TABLE "safety_briefing_acceptances" ADD CONSTRAINT "safety_briefing_acceptances_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;