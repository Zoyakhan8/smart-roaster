import { pgEnum, pgTable,serial,integer, timestamp,unique} from "drizzle-orm/pg-core";

export const monthlyRosterStatusEnum = pgEnum(
    "monthly_roster_status",
    ["draft", "published"]
);

export const monthlyRosters = pgTable(
    "monthly_rosters",
    {
        id: serial("id").primaryKey(),

        year: integer("year").notNull(),

        month: integer("month").notNull(),

        status: monthlyRosterStatusEnum("status")
            .notNull()
            .default("draft"),

        publishedAt: timestamp("published_at", {
            withTimezone: true
        }),
    },
    (table) => [
        unique().on(table.year, table.month)
    ]
);