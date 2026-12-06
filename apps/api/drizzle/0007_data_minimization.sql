-- Data minimization (ADR-0034): clear data the app stores but never reads. From now on Better Auth
-- database hooks keep these columns empty; the columns stay because Better Auth's schema has them.
UPDATE "sessions" SET "ip_address" = NULL, "user_agent" = NULL
  WHERE "ip_address" IS NOT NULL OR "user_agent" IS NOT NULL;--> statement-breakpoint
UPDATE "accounts" SET "access_token" = NULL, "refresh_token" = NULL, "id_token" = NULL,
  "access_token_expires_at" = NULL, "refresh_token_expires_at" = NULL, "scope" = NULL
  WHERE "access_token" IS NOT NULL OR "refresh_token" IS NOT NULL OR "id_token" IS NOT NULL
     OR "scope" IS NOT NULL;--> statement-breakpoint
UPDATE "users" SET "image" = NULL WHERE "image" IS NOT NULL;
