import { and, eq, ne, or } from "drizzle-orm";
import { db } from "../config/db.js";
import { rosterEntries } from "../model/rosterSchema.ts";
import { employees, employeeAvailability, employeeWeeklyOffs } from "../model/employeeSchema.ts";
import { employeeAssign } from "../model/brandProcessSchema.ts";
import { brandProcesses } from "../model/brandProcessSchema.ts";
import { operatingRules } from "../model/operatingSchema.ts";
import { calendarExceptions } from "../model/calendarSchema.ts";
import { rosterConflict } from "../model/rosterSchema.ts";
import { ensureMonthDraft } from "../utils/rosterMonth.js";
import { brands, processes } from "../model/brandSchema.ts";
export const reassignEmployee = async (req, res) => {
    try {
        const entryId = Number(req.params.entryId);
        const newEmployeeId = Number(req.body.employeeId);

        if (
            !Number.isInteger(entryId) || entryId <= 0 ||
            !Number.isInteger(newEmployeeId) || newEmployeeId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid entryId and employeeId are required."
            });
        }

        const updatedEntry = await db.transaction(async (tx) => {

            // 1. Find existing assignment.
            const [entry] = await tx
                .select()
                .from(rosterEntries)
                .where(eq(rosterEntries.id, entryId))
                .limit(1);

            if (!entry) {
                throw new Error("ROSTER_ENTRY_NOT_FOUND");
            }
            await ensureMonthDraft(tx, entry.date);

            if (entry.status !== "scheduled") {
                throw new Error("ENTRY_NOT_SCHEDULED");
            }

            if (entry.employeeId === newEmployeeId) {
                throw new Error("SAME_EMPLOYEE");
            }

            // 2. Check employee.
            const [employee] = await tx
                .select()
                .from(employees)
                .where(eq(employees.id, newEmployeeId))
                .limit(1);

            if (!employee || !employee.isActive) {
                throw new Error("EMPLOYEE_INACTIVE");
            }

            // 3. Check eligibility.
            const [eligibility] = await tx
                .select()
                .from(employeeAssign)
                .where(
                    and(
                        eq(employeeAssign.employeeId, newEmployeeId),
                        eq(
                            employeeAssign.brandProcessId,
                            entry.brandProcessId
                        )
                    )
                )
                .limit(1);

            if (!eligibility) {
                throw new Error("EMPLOYEE_NOT_ELIGIBLE");
            }

            // 4. Check leave/unavailability.
            const [leave] = await tx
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
                throw new Error(
                    `EMPLOYEE_UNAVAILABLE:${leave.availabilityType}`
                );
            }

            // 5. Check weekly off.
            const [year, month, day] =
                entry.date.split("-").map(Number);

            const date = new Date(year, month - 1, day);

            const weekdays = [
                "sunday", "monday", "tuesday", "wednesday",
                "thursday", "friday", "saturday"
            ];

            const dayOfWeek = weekdays[date.getDay()];

            const [weeklyOff] = await tx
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
                throw new Error("EMPLOYEE_WEEKLY_OFF");
            }

            // 6. Check duplicate assignment.
            const [existingAssignment] = await tx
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
                throw new Error("EMPLOYEE_ALREADY_ASSIGNED");
            }

            // 7. Update and mark as manual.
            const [updated] = await tx
                .update(rosterEntries)
                .set({
                    employeeId: newEmployeeId,
                    origin: "manual"
                })
                .where(eq(rosterEntries.id, entryId))
                .returning();

            return updated;
        });

        return res.status(200).json({
            success: true,
            message: "Employee reassigned successfully.",
            updatedEntry
        });

    } catch (error) {
        const errors = {
            ROSTER_MONTH_PUBLISHED: [423, "This month's roster is published. Unpublish it before making changes."],
            ROSTER_ENTRY_NOT_FOUND: [404, "Roster entry not found."],
            ENTRY_NOT_SCHEDULED: [400, "Only scheduled entries can be reassigned."],
            SAME_EMPLOYEE: [400, "This employee is already assigned."],
            EMPLOYEE_INACTIVE: [400, "Employee does not exist or is inactive."],
            EMPLOYEE_NOT_ELIGIBLE: [400, "Employee is not eligible for this process."],
            EMPLOYEE_WEEKLY_OFF: [400, "Employee has a weekly off on this date."],
            EMPLOYEE_ALREADY_ASSIGNED: [409, "Employee is already assigned to another process on this date."]
        };

        if (error.message.startsWith("EMPLOYEE_UNAVAILABLE:")) {
            return res.status(400).json({
                success: false,
                message: `Employee is unavailable: ${error.message.split(":")[1]}.`
            });
        }

        if (errors[error.message]) {
            const [status, message] = errors[error.message];

            return res.status(status).json({
                success: false,
                message
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Employee already has an assignment on this date."
            });
        }

        console.error("Reassignment error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to reassign employee."
        });
    }
};
export const createManualAssignment = async (req, res) => {
    try {
        const body = req.body ?? {};

        const employeeId = Number(body.employeeId);
        const brandProcessId = Number(body.brandProcessId);
        const date = body.date;

        // 1. Validate input.
        if (
            !Number.isInteger(employeeId) || employeeId <= 0 ||
            !Number.isInteger(brandProcessId) || brandProcessId <= 0 ||
            typeof date !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid employeeId, brandProcessId and date are required."
            });
        }

        const [year, month, day] = date.split("-").map(Number);
        const dateObject = new Date(Date.UTC(year, month - 1, day));

        if (
            dateObject.getUTCFullYear() !== year ||
            dateObject.getUTCMonth() !== month - 1 ||
            dateObject.getUTCDate() !== day
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid calendar date."
            });
        }

        const weekdays = [
            "sunday", "monday", "tuesday", "wednesday",
            "thursday", "friday", "saturday"
        ];

        const dayOfWeek = weekdays[dateObject.getUTCDay()];

        const result = await db.transaction(async (tx) => {
            await ensureMonthDraft(tx, date);
            // 2. Check employee.
            const [employee] = await tx
                .select()
                .from(employees)
                .where(eq(employees.id, employeeId))
                .limit(1);

            if (!employee || !employee.isActive) {
                throw new Error("EMPLOYEE_INACTIVE");
            }

            // 3. Check brand-process.
            const [brandProcess] = await tx
                .select()
                .from(brandProcesses)
                .where(eq(brandProcesses.id, brandProcessId))
                .limit(1);

            if (!brandProcess) {
                throw new Error("BRAND_PROCESS_NOT_FOUND");
            }

            // 4. Check employee eligibility.
            const [eligibility] = await tx
                .select()
                .from(employeeAssign)
                .where(
                    and(
                        eq(employeeAssign.employeeId, employeeId),
                        eq(employeeAssign.brandProcessId, brandProcessId)
                    )
                )
                .limit(1);

            if (!eligibility) {
                throw new Error("EMPLOYEE_NOT_ELIGIBLE");
            }

            // 5. Check leave or unavailability.
            const [leave] = await tx
                .select()
                .from(employeeAvailability)
                .where(
                    and(
                        eq(employeeAvailability.employeeId, employeeId),
                        eq(employeeAvailability.date, date)
                    )
                )
                .limit(1);

            if (leave) {
                throw new Error(
                    `EMPLOYEE_UNAVAILABLE:${leave.availabilityType}`
                );
            }

            // 6. Check weekly off.
            const [weeklyOff] = await tx
                .select()
                .from(employeeWeeklyOffs)
                .where(
                    and(
                        eq(employeeWeeklyOffs.employeeId, employeeId),
                        eq(employeeWeeklyOffs.dayOfWeek, dayOfWeek)
                    )
                )
                .limit(1);

            if (weeklyOff) {
                throw new Error("EMPLOYEE_WEEKLY_OFF");
            }

            // 7. Check whether the process operates on this date.
            const [exception] = await tx
                .select()
                .from(calendarExceptions)
                .where(
                    and(
                        eq(calendarExceptions.brandProcessId, brandProcessId),
                        eq(calendarExceptions.date, date)
                    )
                )
                .limit(1);

            let isOperating;
            let minimumStaff;

            if (exception) {
                isOperating = exception.isOperating;
                minimumStaff = exception.minimumStaff;
            } else {
                const [rule] = await tx
                    .select()
                    .from(operatingRules)
                    .where(
                        and(
                            eq(operatingRules.brandProcessId, brandProcessId),
                            eq(operatingRules.dayOfWeek, dayOfWeek)
                        )
                    )
                    .limit(1);

                isOperating = rule?.isOperating ?? false;
                minimumStaff = rule?.minimumStaff ?? 0;
            }

            if (!isOperating) {
                throw new Error("PROCESS_NOT_OPERATING");
            }

            if (minimumStaff <= 0) {
                throw new Error("NO_STAFFING_REQUIREMENT");
            }

            // 8. Check whether this employee already has an entry that day.
            const [existingEmployeeAssignment] = await tx
                .select()
                .from(rosterEntries)
                .where(
                    and(
                        eq(rosterEntries.employeeId, employeeId),
                        eq(rosterEntries.date, date)
                    )
                )
                .limit(1);

            if (existingEmployeeAssignment) {
                throw new Error("EMPLOYEE_ALREADY_ASSIGNED");
            }

            // 9. Check current staffing for this process.
            const currentAssignments = await tx
                .select({ id: rosterEntries.id })
                .from(rosterEntries)
                .where(
                    and(
                        eq(rosterEntries.brandProcessId, brandProcessId),
                        eq(rosterEntries.date, date),
                        eq(rosterEntries.status, "scheduled")
                    )
                );

            if (currentAssignments.length >= minimumStaff) {
                throw new Error("STAFFING_ALREADY_FILLED");
            }

            // 10. Create manual assignment.
            const [newEntry] = await tx
                .insert(rosterEntries)
                .values({
                    employeeId,
                    brandProcessId,
                    date,
                    status: "scheduled",
                    origin: "manual"
                })
                .returning();

            const assignedCount = currentAssignments.length + 1;
            const staffingGap = Math.max(0, minimumStaff - assignedCount);

            // 11. Resolve staffing conflicts only when fully staffed.
            if (staffingGap === 0) {
                await tx
                    .update(rosterConflict)
                    .set({ status: "resolved" })
                    .where(
                        and(
                            eq(rosterConflict.brandProcessId, brandProcessId),
                            eq(rosterConflict.date, date),
                            eq(rosterConflict.status, "open"),
                            or(
                                eq(rosterConflict.conflictType, "coverage_gap"),
                                eq(rosterConflict.conflictType, "insufficient_staff")
                            )
                        )
                    );
            }

            return {
                newEntry,
                minimumStaff,
                assignedCount,
                staffingGap
            };
        });

        return res.status(201).json({
            success: true,
            message: "Manual assignment created successfully.",
            ...result
        });

    } catch (error) {
        const errors = {
            ROSTER_MONTH_PUBLISHED: [
                423,
                "This month's roster is published. Unpublish it before making changes."
            ],
            EMPLOYEE_INACTIVE: [400, "Employee does not exist or is inactive."],
            BRAND_PROCESS_NOT_FOUND: [404, "Brand-process not found."],
            EMPLOYEE_NOT_ELIGIBLE: [400, "Employee is not eligible for this process."],
            EMPLOYEE_WEEKLY_OFF: [400, "Employee has a weekly off on this date."],
            PROCESS_NOT_OPERATING: [400, "This process is not operating on this date."],
            NO_STAFFING_REQUIREMENT: [400, "No staffing requirement exists for this date."],
            EMPLOYEE_ALREADY_ASSIGNED: [409, "Employee already has an assignment on this date."],
            STAFFING_ALREADY_FILLED: [409, "This process has already met its staffing requirement."]
        };

        if (error.message.startsWith("EMPLOYEE_UNAVAILABLE:")) {
            return res.status(400).json({
                success: false,
                message: `Employee is unavailable: ${error.message.split(":")[1]}.`
            });
        }

        if (errors[error.message]) {
            const [status, message] = errors[error.message];

            return res.status(status).json({
                success: false,
                message
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Employee already has an assignment on this date."
            });
        }

        console.error("Manual assignment error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create manual assignment."
        });
    }
};

export const getManualOptions = async (req, res) => {
    try {
        const { date, brandProcessId, excludeEntryId } = req.query;

        if (
            typeof date !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date)
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid date is required."
            });
        }

        const [year, month, day] = date.split("-").map(Number);
        const dateObject = new Date(Date.UTC(year, month - 1, day));

        if (
            dateObject.getUTCFullYear() !== year ||
            dateObject.getUTCMonth() !== month - 1 ||
            dateObject.getUTCDate() !== day
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid calendar date."
            });
        }

        const weekdays = [
            "sunday", "monday", "tuesday", "wednesday",
            "thursday", "friday", "saturday"
        ];

        const dayOfWeek = weekdays[dateObject.getUTCDay()];

        const parsedBrandProcessId =
            brandProcessId === undefined
                ? null
                : Number(brandProcessId);

        const parsedExcludeEntryId =
            excludeEntryId === undefined
                ? null
                : Number(excludeEntryId);

        if (
            parsedBrandProcessId !== null &&
            (!Number.isInteger(parsedBrandProcessId) ||
                parsedBrandProcessId <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid brand-process ID."
            });
        }

        if (
            parsedExcludeEntryId !== null &&
            (!Number.isInteger(parsedExcludeEntryId) ||
                parsedExcludeEntryId <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid roster entry ID."
            });
        }

        // Get operating brand-process combinations.
        let combinations = await db
            .select({
                brandProcessId: brandProcesses.id,
                brandName: brands.name,
                processName: processes.name,
                minimumStaff: brandProcesses.minimumStaff
            })
            .from(brandProcesses)
            .innerJoin(brands, eq(brandProcesses.brandId, brands.id))
            .innerJoin(processes, eq(brandProcesses.processId, processes.id));

        if (parsedBrandProcessId !== null) {
            combinations = combinations.filter(
                (item) => item.brandProcessId === parsedBrandProcessId
            );
        }

        // Fetch availability information for this date.
        const [unavailableRows, weeklyOffRows, existingRows] =
            await Promise.all([
                db.select({
                    employeeId: employeeAvailability.employeeId
                })
                    .from(employeeAvailability)
                    .where(eq(employeeAvailability.date, date)),

                db.select({
                    employeeId: employeeWeeklyOffs.employeeId
                })
                    .from(employeeWeeklyOffs)
                    .where(eq(employeeWeeklyOffs.dayOfWeek, dayOfWeek)),

                db.select({
                    id: rosterEntries.id,
                    employeeId: rosterEntries.employeeId
                })
                    .from(rosterEntries)
                    .where(
                        parsedExcludeEntryId !== null
                            ? and(
                                eq(rosterEntries.date, date),
                                ne(rosterEntries.id, parsedExcludeEntryId)
                            )
                            : eq(rosterEntries.date, date)
                    )
            ]);

        const unavailableIds = new Set(
            unavailableRows.map((row) => row.employeeId)
        );

        const weeklyOffIds = new Set(
            weeklyOffRows.map((row) => row.employeeId)
        );

        const assignedIds = new Set(
            existingRows.map((row) => row.employeeId)
        );

        const options = [];

        for (const combination of combinations) {
            // Check calendar exception first.
            const [exception] = await db
                .select()
                .from(calendarExceptions)
                .where(
                    and(
                        eq(
                            calendarExceptions.brandProcessId,
                            combination.brandProcessId
                        ),
                        eq(calendarExceptions.date, date)
                    )
                )
                .limit(1);

            let isOperating;
            let minimumStaff;

            if (exception) {
                isOperating = exception.isOperating;
                minimumStaff =
                    exception.minimumStaff ?? combination.minimumStaff;
            } else {
                const [rule] = await db
                    .select()
                    .from(operatingRules)
                    .where(
                        and(
                            eq(
                                operatingRules.brandProcessId,
                                combination.brandProcessId
                            ),
                            eq(operatingRules.dayOfWeek, dayOfWeek)
                        )
                    )
                    .limit(1);

                isOperating = rule?.isOperating ?? false;
                minimumStaff =
                    rule?.minimumStaff ?? combination.minimumStaff;
            }

            if (!isOperating || minimumStaff <= 0) continue;

            // Find qualified, active employees.
            const qualifiedEmployees = await db
                .select({
                    id: employees.id,
                    name: employees.name,
                    email: employees.email
                })
                .from(employeeAssign)
                .innerJoin(
                    employees,
                    eq(employeeAssign.employeeId, employees.id)
                )
                .where(
                    and(
                        eq(
                            employeeAssign.brandProcessId,
                            combination.brandProcessId
                        ),
                        eq(employees.isActive, true)
                    )
                );

            const eligibleEmployees = qualifiedEmployees.filter(
                (employee) =>
                    !unavailableIds.has(employee.id) &&
                    !weeklyOffIds.has(employee.id) &&
                    !assignedIds.has(employee.id)
            );

            options.push({
                ...combination,
                minimumStaff,
                employees: eligibleEmployees
            });
        }

        return res.status(200).json({
            success: true,
            date,
            options
        });

    } catch (error) {
        console.error("Manual options error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load manual assignment options."
        });
    }
};
