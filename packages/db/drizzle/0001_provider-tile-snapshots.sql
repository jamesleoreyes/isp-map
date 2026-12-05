CREATE TABLE "provider_snapshot_chunks" (
	"snapshot_id" integer NOT NULL,
	"part" integer NOT NULL,
	"payload" "bytea" NOT NULL,
	CONSTRAINT "provider_snapshot_chunks_snapshot_id_part_pk" PRIMARY KEY("snapshot_id","part")
);
--> statement-breakpoint
CREATE TABLE "provider_snapshots" (
	"id" serial PRIMARY KEY NOT NULL,
	"vintage_id" text NOT NULL,
	"fingerprint" text NOT NULL,
	"version" integer NOT NULL,
	"sha256" text NOT NULL,
	"raw_bytes" integer NOT NULL,
	"compressed_bytes" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "provider_snapshot_chunks" ADD CONSTRAINT "provider_snapshot_chunks_snapshot_id_provider_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."provider_snapshots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_snapshots" ADD CONSTRAINT "provider_snapshots_vintage_id_vintages_id_fk" FOREIGN KEY ("vintage_id") REFERENCES "public"."vintages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "provider_snapshot_identity" ON "provider_snapshots" USING btree ("vintage_id","fingerprint","version");