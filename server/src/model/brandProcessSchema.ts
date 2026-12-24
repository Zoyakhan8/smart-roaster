import { integer, pgTable, serial, unique } from "drizzle-orm/pg-core";
import { brands, processes } from "./brandSchema";
import { employees } from "./employeeSchema";

export const brandProcesses=pgTable("brandProcesses",{
    id:serial("id").primaryKey().notNull(),
    brandId:integer("brand_id").references(()=>brands.id,{onDelete:"restrict"}).notNull(),
    processId:integer("process_id").references(()=>processes.id,{onDelete:"restrict"}).notNull(),
    minimumStaff:integer("min_staff").notNull()
},
(table) => [
    unique().on(table.brandId, table.processId),
  ])
export const employeeAssign=pgTable("employee_assignments",{
    id:serial("id").primaryKey().notNull(),
    employeeId:integer("employee_id").references(()=>employees.id,{onDelete:"restrict"}).notNull(),
    brandProcessId:integer("brand_process_id").references(()=>brandProcesses.id,{onDelete:"restrict"}).notNull(),
},
(table) => [
    unique().on(table.employeeId, table.brandProcessId),
])