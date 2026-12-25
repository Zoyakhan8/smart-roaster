import { and, eq, ne } from "drizzle-orm";
import { db } from "../config/db";

import {
    rosterEntries
} from "../model/rosterSchema";

import {
    employees,
    employeeAvailability,
    employeeWeeklyOffs
} from "../model/employeeSchema";

import {
    employeeAssign
} from "../model/brandProcessSchema";


export const reassignEmployee = async (req, res) => {
    try {
        const entryId = Number(req.params.entryId);
        const { employeeId } = req.body;

        if (
            !Number.isInteger(entryId) || entryId <= 0 ||
            !Number.isInteger(Number(employeeId)) ||
            Number(employeeId) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid entryId and employeeId are required."
            });
        }

        const newEmployeeId = Number(employeeId);

        // 1. Find the existing roster entry
        const [entry] = await db
            .select()
            .from(rosterEntries)
            .where(eq(rosterEntries.id, entryId))
            .limit(1);

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Roster entry not found."
            });
        }

        if (entry.status !== "scheduled") {
            return res.status(400).json({
                success: false,
                message: "Only scheduled entries can be reassigned."
            });
        }

        if (entry.employeeId === newEmployeeId) {
            return res.status(400).json({
                success: false,
                message: "This employee is already assigned."
            });
        }

        // 2. Check whether employee exists and is active
        const [employee] = await db
            .select()
            .from(employees)
            .where(eq(employees.id, newEmployeeId))
            .limit(1);

        if (!employee || !employee.isActive) {
            return res.status(400).json({
                success: false,
                message: "Employee does not exist or is inactive."
            });
        }

        // 3. Check process eligibility
        const [eligibility] = await db
            .select()
            .from(employeeAssign)
            .where(
                and(
                    eq(employeeAssign.employeeId, newEmployeeId),
                    eq(employeeAssign.brandProcessId, entry.brandProcessId)
                )
            )
            .limit(1);

        if (!eligibility) {
            return res.status(400).json({
                success: false,
                message: "Employee is not eligible for this process."
            });
        }

        // 4. Check employee availability
        const [leave] = await db
            .select()
            .from(employeeAvailability)
            .where(
                and(
                    eq(employeeAvailability.employeeId, newEmployeeId),
                    eq(employeeAvailability.date, entry.date)
                )
            )
            .limit(1);

        if (leave) {
            return res.status(400).json({
                success: false,
                message: `Employee is unavailable: ${leave.availabilityType}.`
            });
        }

        // 5. Check weekly off
        const [year, month, day] = entry.date.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        const weekdays = [
            "sunday", "monday", "tuesday", "wednesday",
            "thursday", "friday", "saturday"
        ];

        const dayOfWeek = weekdays[date.getDay()];

        const [weeklyOff] = await db
            .select()
            .from(employeeWeeklyOffs)
            .where(
                and(
                    eq(employeeWeeklyOffs.employeeId, newEmployeeId),
                    eq(employeeWeeklyOffs.dayOfWeek, dayOfWeek)
                )
            )
            .limit(1);

        if (weeklyOff) {
            return res.status(400).json({
                success: false,
                message: "Employee has a weekly off on this date."
            });
        }

        // 6. Check duplicate assignment on the same date
        const [existingAssignment] = await db
            .select()
            .from(rosterEntries)
            .where(
                and(
                    eq(rosterEntries.employeeId, newEmployeeId),
                    eq(rosterEntries.date, entry.date),
                    ne(rosterEntries.id, entryId)
                )
            )
            .limit(1);

        if (existingAssignment) {
            return res.status(409).json({
                success: false,
                message: "Employee is already assigned to another process on this date."
            });
        }

        // 7. Update roster entry
        const [updatedEntry] = await db
            .update(rosterEntries)
            .set({
                employeeId: newEmployeeId
            })
            .where(eq(rosterEntries.id, entryId))
            .returning();

        return res.status(200).json({
            success: true,
            message: "Employee reassigned successfully.",
            updatedEntry
        });

    } catch (error) {
        console.error("Reassignment error:", error);

        // PostgreSQL unique constraint violation
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Employee already has an assignment on this date."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to reassign employee."
        });
    }
};