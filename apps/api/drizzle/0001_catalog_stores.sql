CREATE TYPE "public"."collection_policy" AS ENUM('api', 'structured_data', 'disabled');--> statement-breakpoint
CREATE TABLE "stores" (
	"id" uuid PRIMARY KEY NOT NULL,
	"domain" text NOT NULL,
	"name" text NOT NULL,
	"collection_policy" "collection_policy" NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "stores_domain_unique" UNIQUE("domain")
);
