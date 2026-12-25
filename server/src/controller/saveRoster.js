
import { and, eq, gte, lte } from "drizzle-orm";

import { db } from "../config/db.js";
import {
    rosterEntries,
    rosterConflict
} from "../model/rosterSchema.ts";
import { monthlyRosters } from "../model/monthyRosterSchema.ts";

export const saveMonthlyRoster = async (
    monthlyRoster,
    year,
    month
) => {
    const rosterRecords = [];
    const conflictRecords = [];

    const lastDay = new Date(year, month, 0).getDate();

    const firstDate =
        `${year}-${String(month).padStart(2, "0")}-01`;

    const lastDate =
        `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

    for (const day of monthlyRoster) {
        for (const process of day.assignments) {
            for (const employee of process.assignedEmployees) {
                rosterRecords.push({
                    employeeId: employee.employeeId,
                    brandProcessId: process.brandProcessId,
                    date: day.date,
                    status: "scheduled",
                    origin: "generated"
                });
            }

            if (process.staffingGap > 0) {
                const conflictType =
                    process.eligibleEmployees.length <
                    process.minimumStaff
                        ? "insufficient_staff"
                        : "coverage_gap";

                conflictRecords.push({
                    brandProcessId: process.brandProcessId,
                    conflictType,
                    description:
                        `${process.brand} - ${process.process}: ` +
                        `Required ${process.minimumStaff}, ` +
                        `assigned ${process.assignedCount}, ` +
                        `shortage ${process.staffingGap}.`,
                    date: day.date,
                    status: "open",
                    origin: "generated"
                });
            }
        }
    }

    await db.transaction(async (tx) => {
        // Ensure a monthly roster record exists.
        await tx.insert(monthlyRosters)
            .values({
                year,
                month,
                status: "draft"
            })
            .onConflictDoNothing();

        // Lock the month row so publishing and regeneration
        // cannot proceed concurrently without coordination.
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
            const error = new Error(
                "This month's roster is published. Unpublish it before regenerating."
            );
            error.code = "ROSTER_MONTH_PUBLISHED";
            throw error;
        }

        // Delete only generated scheduled assignments.
        await tx.delete(rosterEntries).where(
            and(
                gte(rosterEntries.date, firstDate),
                lte(rosterEntries.date, lastDate),
                eq(rosterEntries.origin, "generated"),
                eq(rosterEntries.status, "scheduled")
            )
        );

        // Delete only generated open conflicts.
        await tx.delete(rosterConflict).where(
            and(
                gte(rosterConflict.date, firstDate),
                lte(rosterConflict.date, lastDate),
                eq(rosterConflict.origin, "generated"),
                eq(rosterConflict.status, "open")
            )
        );

        if (rosterRecords.length > 0) {
            await tx.insert(rosterEntries).values(rosterRecords);
        }

        if (conflictRecords.length > 0) {
            await tx.insert(rosterConflict).values(conflictRecords);
        }
    });

    return {
        savedAssignments: rosterRecords.length,
        savedConflicts: conflictRecords.length
    };
};
