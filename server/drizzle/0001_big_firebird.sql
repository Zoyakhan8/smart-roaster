CREATE TABLE "calendar_exceptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"brand_process_id" integer NOT NULL,
	"date" date NOT NULL,
	"name" text NOT NULL,
	"is_operating" boolean DEFAULT false NOT NULL,
	"minimum_staff" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "calendar_exceptions_brand_process_id_date_unique" UNIQUE("brand_process_id","date")
);
--> statement-breakpoint
ALTER TABLE "calendar_exceptions" ADD CONSTRAINT "calendar_exceptions_brand_process_id_brandProcesses_id_fk" FOREIGN KEY ("brand_process_id") REFERENCES "public"."brandProcesses"("id") ON DELETE restrict ON UPDATE no action;