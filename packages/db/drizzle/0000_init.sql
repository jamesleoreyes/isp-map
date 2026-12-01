CREATE TYPE "public"."vintage_status" AS ENUM('loading', 'loaded', 'active', 'retired');--> statement-breakpoint
CREATE TABLE "vintages" (
	"id" text PRIMARY KEY NOT NULL,
	"schema_name" text NOT NULL,
	"as_of" date NOT NULL,
	"status" "vintage_status" DEFAULT 'loading' NOT NULL,
	"files_fingerprint" text NOT NULL,
	"stats" jsonb,
	"loaded_at" timestamp with time zone,
	"activated_at" timestamp with time zone,
	CONSTRAINT "vintages_schemaName_unique" UNIQUE("schema_name")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "vintages_one_active" ON "vintages" USING btree ("status") WHERE "vintages"."status" = 'active';