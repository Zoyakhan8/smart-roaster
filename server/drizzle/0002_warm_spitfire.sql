ALTER TABLE "roster_entries" DROP CONSTRAINT "roster_entries_employee_id_brand_process_id_date_unique";--> statement-breakpoint
ALTER TABLE "roster_conflict" ADD COLUMN "origin" text DEFAULT 'generated' NOT NULL;--> statement-breakpoint
ALTER TABLE "roster_entries" ADD COLUMN "origin" text DEFAULT 'generated' NOT NULL;--> statement-breakpoint
ALTER TABLE "roster_entries" ADD CONSTRAINT "roster_entries_employee_id_date_unique" UNIQUE("employee_id","date");