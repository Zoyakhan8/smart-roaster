import { type AnyPgColumn, boolean, date, integer, pgEnum, pgTable, serial, text, unique} from "drizzle-orm/pg-core";
export const employees=pgTable("employees",{
    id:serial("employee_id").primaryKey(),
    name:text("name").notNull(),
    email:text("email").notNull().unique(),
    podId:integer("pod_id")
    .references(():AnyPgColumn=>pods.id,{onDelete:"restrict"})
    .notNull(),
    isActive:boolean("is_active").notNull().default(true),
});
export const pods=pgTable("pods",{
    id:serial("pod_id").primaryKey(),
    name:text("name").notNull(),
    leadEmployeeId:integer("lead_employee_id")
    .references(():AnyPgColumn=> employees.id,{onDelete:"set null"}),
})
export const weekDayEnum = pgEnum("week_day", [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

export const employeeWeeklyOffs = pgTable("employee_weekly_offs",{
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    dayOfWeek: weekDayEnum("day_of_week").notNull(),
  },
  (table) => [
    unique().on(table.employeeId, table.dayOfWeek),
  ]
);
export const availabilityTypeEnum = pgEnum("availability_type", [
  "planned_leave",
  "comp_off",
  "sick_leave",
  "other",
]);

export const employeeAvailability = pgTable("employee_availability",{
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    date: date("date", { mode: "string" }).notNull(),
    availabilityType: availabilityTypeEnum("availability_type")
      .notNull(),
    reason: text("reason"),
  },
  (table) => [
    unique().on(table.employeeId, table.date),
  ]
);