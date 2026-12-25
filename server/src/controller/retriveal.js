import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "../config/db.js";
import { rosterEntries } from "../model/rosterSchema.ts";
import { employees, pods } from "../model/employeeSchema.ts";
import { brandProcesses } from "../model/brandProcessSchema.ts";
import { brands, processes } from "../model/brandSchema.ts";
import { rosterConflict } from "../model/rosterSchema.ts";
export const getRoster = async (req, res) => {
    try {
        const {
            year,
            month,
            employeeId,
            podId,
            brandId,
            processId,
            status
        } = req.query;

        // Validate year and month
        const numericYear = Number(year);
        const numericMonth = Number(month);

        if (
            !Number.isInteger(numericYear) ||
            !Number.isInteger(numericMonth) ||
            numericYear < 2000 ||
            numericMonth < 1 ||
            numericMonth > 12
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid year and month are required"
            });
        }

        // Calculate monthly date range
        const firstDay =
            `${numericYear}-${String(numericMonth).padStart(2, "0")}-01`;

        const lastDate = new Date(
            numericYear,
            numericMonth,
            0
        ).getDate();

        const lastDay =
            `${numericYear}-${String(numericMonth).padStart(2, "0")}-${String(lastDate).padStart(2, "0")}`;

        // Build filters
        const conditions = [
            gte(rosterEntries.date, firstDay),
            lte(rosterEntries.date, lastDay)
        ];

        const optionalFilters = [
            [employeeId, rosterEntries.employeeId],
            [podId, employees.podId],
            [brandId, brandProcesses.brandId],
            [processId, brandProcesses.processId],
            [status, rosterEntries.status],
        ];
        for (const [value, column] of optionalFilters) {
            if (value !== undefined) {
                if (value === "") {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid filter value"
                    });
                }

                const parsedValue =
                    column === rosterEntries.status
                        ? value
                        : Number(value);

                if (
                    column !== rosterEntries.status &&
                    (!Number.isInteger(parsedValue) || parsedValue <= 0)
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid numeric filter"
                    });
                }

                conditions.push(eq(column, parsedValue));
            }
        }


        const roster = await db.select({
            rosterEntryId: rosterEntries.id,
            date: rosterEntries.date,
            status: rosterEntries.status,

            employeeId: employees.id,
            employeeName: employees.name,
            employeeEmail: employees.email,

            podId: pods.id,
            podName: pods.name,

            brandProcessId: brandProcesses.id,
            brandId: brands.id,
            brandName: brands.name,

            processId: processes.id,
            processName: processes.name
        })
            .from(rosterEntries)
            .innerJoin(
                employees,
                eq(rosterEntries.employeeId, employees.id)
            )
            .innerJoin(
                pods,
                eq(employees.podId, pods.id)
            )
            .innerJoin(
                brandProcesses,
                eq(rosterEntries.brandProcessId, brandProcesses.id)
            )
            .innerJoin(
                brands,
                eq(brandProcesses.brandId, brands.id)
            )
            .innerJoin(
                processes,
                eq(brandProcesses.processId, processes.id)
            )
            .where(and(...conditions))
            .orderBy(rosterEntries.date);


        return res.status(200).json({
            success: true,
            count: roster.length,
            filters: {
                year: numericYear,
                month: numericMonth,
                employeeId,
                podId,
                brandId,
                processId,
                status
            },
            roster
        });

    } catch (error) {
        console.error("Get roster error:", error);
        console.error("Error message:", error.message);
        console.error("Error stack:", error.stack);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
export const getConflicts = async (req, res) => {
    try {
        const {
            year,
            month,
            status,
            conflictType,
            brandId,
            processId
        } = req.query;

        const conditions = [];

        // Date filters
        if (year !== undefined || month !== undefined) {
            const numericYear = Number(year);
            const numericMonth = Number(month);

            if (
                !Number.isInteger(numericYear) ||
                !Number.isInteger(numericMonth) ||
                numericYear < 2000 ||
                numericMonth < 1 ||
                numericMonth > 12
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Valid year and month are required together"
                });
            }

            const firstDay =
                `${numericYear}-${String(numericMonth).padStart(2, "0")}-01`;

            const lastDate = new Date(
                numericYear,
                numericMonth,
                0
            ).getDate();

            const lastDay =
                `${numericYear}-${String(numericMonth).padStart(2, "0")}-${String(lastDate).padStart(2, "0")}`;

            conditions.push(
                gte(rosterConflict.date, firstDay),
                lte(rosterConflict.date, lastDay)
            );
        }

        // Enum filters
        const validStatuses = [
            "open", "resolved", "ignored", "closed"
        ];

        const validTypes = [
            "coverage_gap",
            "insufficient_staff",
            "employee_unavailable",
            "overlapping_assignment",
            "rule_violation"
        ];

        if (status !== undefined) {
            if (!validStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid conflict status"
                });
            }
            conditions.push(eq(rosterConflict.status, status));
        }

        if (conflictType !== undefined) {
            if (!validTypes.includes(conflictType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid conflict type"
                });
            }
            conditions.push(eq(rosterConflict.conflictType, conflictType));
        }

        // Numeric filters
        for (const [value, column] of [
            [brandId, brandProcesses.brandId],
            [processId, brandProcesses.processId]
        ]) {
            if (value !== undefined) {
                const parsed = Number(value);

                if (!Number.isInteger(parsed) || parsed <= 0) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid brand or process ID"
                    });
                }

                conditions.push(eq(column, parsed));
            }
        }

        const query = db.select({
            conflictId: rosterConflict.id,
            date: rosterConflict.date,
            conflictType: rosterConflict.conflictType,
            description: rosterConflict.description,
            status: rosterConflict.status,

            brandProcessId: brandProcesses.id,
            brandId: brands.id,
            brandName: brands.name,

            processId: processes.id,
            processName: processes.name,

            employeeId: employees.id,
            employeeName: employees.name
        })
            .from(rosterConflict)
            .leftJoin(
                brandProcesses,
                eq(rosterConflict.brandProcessId, brandProcesses.id)
            )
            .leftJoin(
                brands,
                eq(brandProcesses.brandId, brands.id)
            )
            .leftJoin(
                processes,
                eq(brandProcesses.processId, processes.id)
            )
            .leftJoin(
                employees,
                eq(rosterConflict.employeeId, employees.id)
            );

        const conflicts = await query
            .where(conditions.length ? and(...conditions) : undefined)
            .orderBy(rosterConflict.date);

        return res.status(200).json({
            success: true,
            count: conflicts.length,
            conflicts
        });

    } catch (error) {
        console.error("Get conflicts error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch conflicts"
        });
    }
};
