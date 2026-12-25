import { and, gte, lte } from "drizzle-orm";
import { db } from "../config/db";
import {
    rosterEntries,
    rosterConflict
} from "../model/rosterSchema";

export const saveMonthlyRoster = async (monthlyRoster) => {

    const rosterRecords = [];
    const conflictRecords = [];

    for (const day of monthlyRoster) {

        for (const process of day.assignments) {

            // Prepare employee assignments
            process.assignedEmployees.forEach((employee) => {
                rosterRecords.push({
                    employeeId: employee.employeeId,
                    brandProcessId: process.brandProcessId,
                    date: day.date,
                    status: "scheduled"
                });
            });

            // Prepare conflict if staffing requirement is not fulfilled
            if (process.staffingGap > 0) {

                const conflictType =
                    process.eligibleEmployees.length < process.minimumStaff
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
                    status: "open"
                });
            }
        }
    }

    await db.transaction(async (tx) => {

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