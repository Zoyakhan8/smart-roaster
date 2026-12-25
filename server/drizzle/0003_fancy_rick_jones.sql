CREATE TYPE "public"."monthly_roster_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TABLE "monthly_rosters" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"month" integer NOT NULL,
	"status" "monthly_roster_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "monthly_rosters_year_month_unique" UNIQUE("year","month")
);
