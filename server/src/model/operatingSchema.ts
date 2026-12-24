import {
  boolean,
  integer,
  pgTable,
  serial,
  unique,
} from "drizzle-orm/pg-core";

import { brandProcesses } from "./brandProcessSchema";
import { weekDayEnum } from "./employeeSchema";

export const operatingRules = pgTable(
  "operating_rules",
  {
    id: serial("id").primaryKey(),

    brandProcessId: integer("brand_process_id")
      .references(() => brandProcesses.id, { onDelete: "restrict" })
      .notNull(),

    dayOfWeek: weekDayEnum("day_of_week").notNull(),

    isOperating: boolean("is_operating")
      .notNull()
      .default(true),

    minimumStaff: integer("minimum_staff")
      .notNull()
      .default(0),
  },
  (table) => [
    unique().on(table.brandProcessId, table.dayOfWeek),
  ]
);