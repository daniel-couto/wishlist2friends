-- Extensions used by product matching (Phase 2): trigram similarity and accent-insensitive search.
-- Both ship with the official Postgres image (contrib) and are available on Neon/Supabase.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS unaccent;
