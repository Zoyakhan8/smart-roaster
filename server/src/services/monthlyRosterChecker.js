import { and, eq } from "drizzle-orm";
import { db } from "../config/db.js";
import { monthlyRosters } from "../model/rosterSchema.ts";

export const ensureDraftMonth = async (year, month, executor = db) => {
    await executor
        .insert(monthlyRosters)
        .values({
            year,
            month,
            status: "draft",
        })
        .onConflictDoNothing();

    const [monthlyRoster] = await executor
        .select()
        .from(monthlyRosters)
        .where(
            and(
                eq(monthlyRosters.year, year),
                eq(monthlyRosters.month, month)
            )
        )
        .limit(1);

    if (!monthlyRoster) {
        throw new Error("MONTH_STATUS_NOT_FOUND");
    }

    if (monthlyRoster.status === "published") {
        throw new Error("MONTH_PUBLISHED");
    }

    return monthlyRoster;
};