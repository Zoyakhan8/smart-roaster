import { and, eq } from "drizzle-orm";
import { monthlyRosters } from "../model/monthyRosterSchema.ts";

export const ensureMonthDraft = async (tx, date) => {
    const [year, month] = date.split("-").map(Number);

    // Create a draft record if this month does not exist.
    await tx
        .insert(monthlyRosters)
        .values({
            year,
            month,
            status: "draft"
        })
        .onConflictDoNothing();

    // Lock the month record while this transaction runs.
    const [monthRecord] = await tx
        .select()
        .from(monthlyRosters)
        .where(
            and(
                eq(monthlyRosters.year, year),
                eq(monthlyRosters.month, month)
            )
        )
        .for("update")
        .limit(1);

    if (monthRecord?.status === "published") {
        throw new Error("ROSTER_MONTH_PUBLISHED");
    }

    return monthRecord;
};