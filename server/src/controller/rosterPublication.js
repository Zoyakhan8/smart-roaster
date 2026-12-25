
import { and, eq, gte, lte, inArray } from "drizzle-orm";

import { db } from "../config/db.js";
import {  rosterEntries } from "../model/rosterSchema.ts";
import { brandProcesses } from "../model/brandProcessSchema.ts";
import { brands, processes } from "../model/brandSchema.ts";
import { operatingRules } from "../model/operatingSchema.ts";
import { calendarExceptions } from "../model/calendarSchema.ts";
import { monthlyRosters } from "../model/monthyRosterSchema.ts";

const weekdays = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday"
];

const getMonthDates = (year, month) => {
    const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();

    return Array.from({ length: totalDays }, (_, index) => {
        const day = index + 1;
        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    });
};

const validateMonth = (year, month) =>
    Number.isInteger(year) &&
    year >= 2020 &&
    year <= 2100 &&
    Number.isInteger(month) &&
    month >= 1 &&
    month <= 12;

// GET /roster/month-status?year=2026&month=12
export const getMonthStatus = async (req, res) => {
    try {
        const year = Number(req.query.year);
        const month = Number(req.query.month);

        if (!validateMonth(year, month)) {
            return res.status(400).json({
                success: false,
                message: "Valid year and month are required."
            });
        }

        const [record] = await db
            .select()
            .from(monthlyRosters)
            .where(
                and(
                    eq(monthlyRosters.year, year),
                    eq(monthlyRosters.month, month)
                )
            )
            .limit(1);

        return res.status(200).json({
            success: true,
            year,
            month,
            status: record?.status ?? "draft",
            publishedAt: record?.publishedAt ?? null
        });

    } catch (error) {
        console.error("Month status error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve monthly roster status."
        });
    }
};

// Validate staffing requirements before publication.
const validateMonthlyCoverage = async (tx, year, month) => {
    const dates = getMonthDates(year, month);

    const firstDate = dates[0];
    const lastDate = dates[dates.length - 1];

    // Get all configured brand-process combinations.
    const combinations = await tx
        .select({
            brandProcessId: brandProcesses.id,
            brandName: brands.name,
            processName: processes.name
        })
        .from(brandProcesses)
        .innerJoin(brands, eq(brands.id, brandProcesses.brandId))
        .innerJoin(processes, eq(processes.id, brandProcesses.processId));

    const rules = await tx
        .select()
        .from(operatingRules);

    const exceptions = await tx
        .select()
        .from(calendarExceptions)
        .where(
            and(
                gte(calendarExceptions.date, firstDate),
                lte(calendarExceptions.date, lastDate)
            )
        );

    const entries = await tx
        .select({
            date: rosterEntries.date,
            brandProcessId: rosterEntries.brandProcessId,
            status: rosterEntries.status
        })
        .from(rosterEntries)
        .where(
            and(
                gte(rosterEntries.date, firstDate),
                lte(rosterEntries.date, lastDate),
                inArray(rosterEntries.status, ["scheduled", "completed"])
            )
        );

    const ruleMap = new Map();

    rules.forEach((rule) => {
        ruleMap.set(
            `${rule.brandProcessId}:${rule.dayOfWeek}`,
            rule
        );
    });

    const exceptionMap = new Map();

    exceptions.forEach((exception) => {
        exceptionMap.set(
            `${exception.brandProcessId}:${exception.date}`,
            exception
        );
    });

    const staffingMap = new Map();

    entries.forEach((entry) => {
        const key = `${entry.brandProcessId}:${entry.date}`;

        staffingMap.set(
            key,
            (staffingMap.get(key) || 0) + 1
        );
    });

    const gaps = [];

    for (const date of dates) {
        const [yearPart, monthPart, dayPart] =
            date.split("-").map(Number);

        const dateObject = new Date(
            Date.UTC(yearPart, monthPart - 1, dayPart)
        );

        const dayOfWeek = weekdays[dateObject.getUTCDay()];

        for (const combination of combinations) {
            const id = combination.brandProcessId;

            const exception = exceptionMap.get(`${id}:${date}`);

            const weeklyRule = ruleMap.get(
                `${id}:${dayOfWeek}`
            );

            let isOperating = false;
            let minimumStaff = 0;

            if (exception) {
                isOperating = exception.isOperating;
                minimumStaff = exception.minimumStaff;
            } else if (weeklyRule) {
                isOperating = weeklyRule.isOperating;
                minimumStaff = weeklyRule.minimumStaff;
            }

            if (!isOperating || minimumStaff <= 0) {
                continue;
            }

            const assignedStaff =
                staffingMap.get(`${id}:${date}`) || 0;

            if (assignedStaff < minimumStaff) {
                gaps.push({
                    date,
                    brandProcessId: id,
                    brandName: combination.brandName,
                    processName: combination.processName,
                    requiredStaff: minimumStaff,
                    assignedStaff,
                    shortage: minimumStaff - assignedStaff
                });
            }
        }
    }

    return gaps;
};

// POST /roster/publish
export const publishMonthlyRoster = async (req, res) => {
    try {
        const body = req.body ?? {};
        const year = Number(body.year);
        const month = Number(body.month);

        if (!validateMonth(year, month)) {
            return res.status(400).json({
                success: false,
                message: "Valid year and month are required."
            });
        }

        const result = await db.transaction(async (tx) => {

            // Ensure a monthly record exists.
            await tx
                .insert(monthlyRosters)
                .values({
                    year,
                    month,
                    status: "draft"
                })
                .onConflictDoNothing();

            // Lock this month during publication.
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
                throw new Error("ROSTER_ALREADY_PUBLISHED");
            }

            // Validate every operating process and date.
            const gaps = await validateMonthlyCoverage(
                tx,
                year,
                month
            );

            if (gaps.length > 0) {
                return {
                    published: false,
                    gaps
                };
            }

            const [updated] = await tx
                .update(monthlyRosters)
                .set({
                    status: "published",
                    publishedAt: new Date()
                })
                .where(eq(monthlyRosters.id, monthRecord.id))
                .returning();

            return {
                published: true,
                record: updated
            };
        });

        if (!result.published) {
            return res.status(409).json({
                success: false,
                message: "Roster cannot be published because staffing gaps exist.",
                totalGaps: result.gaps.length,
                gaps: result.gaps
            });
        }

        return res.status(200).json({
            success: true,
            message: "Monthly roster published successfully.",
            status: result.record.status,
            publishedAt: result.record.publishedAt
        });

    } catch (error) {
        if (error.message === "ROSTER_ALREADY_PUBLISHED") {
            return res.status(409).json({
                success: false,
                message: "This month's roster is already published."
            });
        }

        console.error("Publish roster error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to publish monthly roster."
        });
    }
};

// POST /roster/unpublish
export const unpublishMonthlyRoster = async (req, res) => {
    try {
        const body = req.body ?? {};
        const year = Number(body.year);
        const month = Number(body.month);

        if (!validateMonth(year, month)) {
            return res.status(400).json({
                success: false,
                message: "Valid year and month are required."
            });
        }

        const updated = await db.transaction(async (tx) => {

            const [record] = await tx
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

            if (!record) {
                throw new Error("ROSTER_MONTH_NOT_FOUND");
            }

            if (record.status !== "published") {
                throw new Error("ROSTER_NOT_PUBLISHED");
            }

            const [result] = await tx
                .update(monthlyRosters)
                .set({
                    status: "draft",
                    publishedAt: null
                })
                .where(eq(monthlyRosters.id, record.id))
                .returning();

            return result;
        });

        return res.status(200).json({
            success: true,
            message: "Monthly roster unpublished successfully.",
            status: updated.status
        });

    } catch (error) {
        if (error.message === "ROSTER_MONTH_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Monthly roster record not found."
            });
        }

        if (error.message === "ROSTER_NOT_PUBLISHED") {
            return res.status(400).json({
                success: false,
                message: "This monthly roster is not published."
            });
        }

        console.error("Unpublish roster error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to unpublish monthly roster."
        });
    }
};
