import { date, integer, pgEnum, pgTable, serial, text, unique } from "drizzle-orm/pg-core";
import { employees } from "./employeeSchema";
import { brandProcesses } from "./brandProcessSchema";
export const rosterEntriesEnum = pgEnum("roster_status", [
    "scheduled",
    "completed",
    "absent",
    "cancelled",
]);
export const conflictEnum = pgEnum("conflict_status", [
    "open",
    "resolved",
    "ignored",
    "closed"
]);
export const conflictTypeEnum = pgEnum("conflict_type", [
    "coverage_gap",
    "insufficient_staff",
    "employee_unavailable",
    "overlapping_assignment",
    "rule_violation",
]);
export const rosterEntries = pgTable("roster_entries", {
    id: serial("id").primaryKey().notNull(),
    employeeId: integer("employee_id")
    .references(() => employees.id, { onDelete: "restrict" })
    .notNull(),
    brandProcessId: integer("brand_process_id")
    .references(() => brandProcesses.id, { onDelete: "restrict" })
    .notNull(),
    date: date("date", { mode: "string" }).notNull(),
    status: rosterEntriesEnum("status")
        .notNull()
        .default("scheduled"),
    origin: text("origin").notNull().default("generated"),
},
(table) => [
  unique().on(
    table.employeeId,
    table.date
  ),
])
export const rosterConflict = pgTable("roster_conflict", {
    id: serial("id").primaryKey().notNull(),
    brandProcessId: integer("brand_process_id").references(() => brandProcesses.id, { onDelete: "restrict" }),
    conflictType: conflictTypeEnum("conflict_type")
        .notNull()
        .default("coverage_gap"),
    description: text("description").notNull(),
    date: date().notNull(),
    status: conflictEnum("status")
        .notNull()
        .default("open"),
    employeeId: integer("employee_id")
    .references(() => employees.id, { onDelete: "restrict" }),
    origin: text("origin").notNull().default("generated"),
})