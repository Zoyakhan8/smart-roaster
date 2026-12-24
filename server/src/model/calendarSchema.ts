import {
  date,
  boolean,
  integer,
  pgTable,
  serial,
  text,
  unique,
} from "drizzle-orm/pg-core";

import { brandProcesses } from "./brandProcessSchema";

export const calendarExceptions = pgTable(
  "calendar_exceptions",
  {
    id: serial("id").primaryKey(),

    brandProcessId: integer("brand_process_id")
      .references(() => brandProcesses.id, { onDelete: "restrict" })
      .notNull(),

    date: date("date", { mode: "string" }).notNull(),

    name: text("name").notNull(),

    isOperating: boolean("is_operating").notNull().default(false),

    minimumStaff: integer("minimum_staff").notNull().default(0),
  },
  (table) => [
    unique().on(table.brandProcessId, table.date),
  ]
);