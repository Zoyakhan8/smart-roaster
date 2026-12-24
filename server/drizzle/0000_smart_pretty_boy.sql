CREATE TYPE "public"."availability_type" AS ENUM('planned_leave', 'comp_off', 'sick_leave', 'other');--> statement-breakpoint
CREATE TYPE "public"."week_day" AS ENUM('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday');--> statement-breakpoint
CREATE TYPE "public"."conflict_status" AS ENUM('open', 'resolved', 'ignored', 'closed');--> statement-breakpoint
CREATE TYPE "public"."conflict_type" AS ENUM('coverage_gap', 'insufficient_staff', 'employee_unavailable', 'overlapping_assignment', 'rule_violation');--> statement-breakpoint
CREATE TYPE "public"."roster_status" AS ENUM('scheduled', 'completed', 'absent', 'cancelled');--> statement-breakpoint
CREATE TABLE "brandProcesses" (
	"id" serial PRIMARY KEY NOT NULL,
	"brand_id" integer NOT NULL,
	"process_id" integer NOT NULL,
	"min_staff" integer NOT NULL,
	CONSTRAINT "brandProcesses_brand_id_process_id_unique" UNIQUE("brand_id","process_id")
);
--> statement-breakpoint
CREATE TABLE "employee_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"brand_process_id" integer NOT NULL,
	CONSTRAINT "employee_assignments_employee_id_brand_process_id_unique" UNIQUE("employee_id","brand_process_id")
);
--> statement-breakpoint
CREATE TABLE "brands" (
	"brand_id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "brands_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "processes" (
	"process_id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "processes_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "employee_availability" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"date" date NOT NULL,
	"availability_type" "availability_type" NOT NULL,
	"reason" text,
	CONSTRAINT "employee_availability_employee_id_date_unique" UNIQUE("employee_id","date")
);
--> statement-breakpoint
CREATE TABLE "employee_weekly_offs" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"day_of_week" "week_day" NOT NULL,
	CONSTRAINT "employee_weekly_offs_employee_id_day_of_week_unique" UNIQUE("employee_id","day_of_week")
);
--> statement-breakpoint
CREATE TABLE "employees" (
	"employee_id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"pod_id" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "employees_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "pods" (
	"pod_id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"lead_employee_id" integer
);
--> statement-breakpoint
CREATE TABLE "operating_rules" (
	"id" serial PRIMARY KEY NOT NULL,
	"brand_process_id" integer NOT NULL,
	"day_of_week" "week_day" NOT NULL,
	"is_operating" boolean DEFAULT true NOT NULL,
	"minimum_staff" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "operating_rules_brand_process_id_day_of_week_unique" UNIQUE("brand_process_id","day_of_week")
);
--> statement-breakpoint
CREATE TABLE "roster_conflict" (
	"id" serial PRIMARY KEY NOT NULL,
	"brand_process_id" integer,
	"conflict_type" "conflict_type" DEFAULT 'coverage_gap' NOT NULL,
	"description" text NOT NULL,
	"date" date NOT NULL,
	"status" "conflict_status" DEFAULT 'open' NOT NULL,
	"employee_id" integer
);
--> statement-breakpoint
CREATE TABLE "roster_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"brand_process_id" integer NOT NULL,
	"date" date NOT NULL,
	"status" "roster_status" DEFAULT 'scheduled' NOT NULL,
	CONSTRAINT "roster_entries_employee_id_brand_process_id_date_unique" UNIQUE("employee_id","brand_process_id","date")
);
--> statement-breakpoint
ALTER TABLE "brandProcesses" ADD CONSTRAINT "brandProcesses_brand_id_brands_brand_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("brand_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brandProcesses" ADD CONSTRAINT "brandProcesses_process_id_processes_process_id_fk" FOREIGN KEY ("process_id") REFERENCES "public"."processes"("process_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_assignments" ADD CONSTRAINT "employee_assignments_employee_id_employees_employee_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("employee_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_assignments" ADD CONSTRAINT "employee_assignments_brand_process_id_brandProcesses_id_fk" FOREIGN KEY ("brand_process_id") REFERENCES "public"."brandProcesses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_availability" ADD CONSTRAINT "employee_availability_employee_id_employees_employee_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("employee_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_weekly_offs" ADD CONSTRAINT "employee_weekly_offs_employee_id_employees_employee_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("employee_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_pod_id_pods_pod_id_fk" FOREIGN KEY ("pod_id") REFERENCES "public"."pods"("pod_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pods" ADD CONSTRAINT "pods_lead_employee_id_employees_employee_id_fk" FOREIGN KEY ("lead_employee_id") REFERENCES "public"."employees"("employee_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operating_rules" ADD CONSTRAINT "operating_rules_brand_process_id_brandProcesses_id_fk" FOREIGN KEY ("brand_process_id") REFERENCES "public"."brandProcesses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_conflict" ADD CONSTRAINT "roster_conflict_brand_process_id_brandProcesses_id_fk" FOREIGN KEY ("brand_process_id") REFERENCES "public"."brandProcesses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_conflict" ADD CONSTRAINT "roster_conflict_employee_id_employees_employee_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("employee_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_entries" ADD CONSTRAINT "roster_entries_employee_id_employees_employee_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("employee_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_entries" ADD CONSTRAINT "roster_entries_brand_process_id_brandProcesses_id_fk" FOREIGN KEY ("brand_process_id") REFERENCES "public"."brandProcesses"("id") ON DELETE restrict ON UPDATE no action;