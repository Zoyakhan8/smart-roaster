import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "../config/db.js";
import { brandProcesses } from "../model/brandProcessSchema.ts";
import { brands, processes } from "../model/brandSchema.ts";
import { employees } from "../model/employeeSchema.ts";
import { rosterEntries } from "../model/rosterSchema.ts";
import { calendarExceptions } from "../model/calendarSchema.ts";
import { operatingRules } from "../model/operatingSchema.ts";
import { generateMonthly } from "./rosterGeneration.js";
import {
    prepareScheduling,
    findBestAllocation
} from "./rosterScheduling.js";
import { buildDailyRequirements } from "./buildRoster.js";

export const generateMonthlyRoster = async (year, month) => {
    const { dates, firstDay, lastDay } =
        generateMonthly(year, month);

    const rules = await db.select({
        brandProcessId: brandProcesses.id,
        brand: brands.name,
        process: processes.name,
        defaultMinimumStaff: brandProcesses.minimumStaff,
        dayOfWeek: operatingRules.dayOfWeek,
        isOperating: operatingRules.isOperating,
        minimumStaff: operatingRules.minimumStaff
    })
        .from(brandProcesses)
        .innerJoin(brands, eq(brands.id, brandProcesses.brandId))
        .innerJoin(processes, eq(processes.id, brandProcesses.processId))
        .leftJoin(
            operatingRules,
            eq(operatingRules.brandProcessId, brandProcesses.id)
        );

    const exceptions = await db.select()
        .from(calendarExceptions)
        .where(
            and(
                gte(calendarExceptions.date, firstDay),
                lte(calendarExceptions.date, lastDay)
            )
        );

    const dailyRequirements = buildDailyRequirements(
        dates,
        rules,
        exceptions
    );

    const monthlyRoster = [];

    for (const day of dailyRequirements) {

        // Load existing manual assignments for this date.
        const manualAssignments = await db.select({
            employeeId: rosterEntries.employeeId,
            brandProcessId: rosterEntries.brandProcessId,
            employeeName: employees.name
        })
            .from(rosterEntries)
            .innerJoin(
                employees,
                eq(rosterEntries.employeeId, employees.id)
            )
            .where(
                and(
                    eq(rosterEntries.date, day.date),
                    eq(rosterEntries.status, "scheduled"),
                    eq(rosterEntries.origin, "manual")
                )
            );

        const schedulingData = await prepareScheduling(
            day.requirements,
            day.date,
            manualAssignments
        );

        const allocation = findBestAllocation(schedulingData);

        const finalRoster = allocation.map(process => {
            const assignedCount =
                process.assignedEmployees.length;

            const staffingGap = Math.max(
                0,
                process.minimumStaff - assignedCount
            );

            return {
                brandProcessId: process.brandProcessId,
                brand: process.brand,
                process: process.process,
                minimumStaff: process.minimumStaff,
                eligibleEmployees: process.eligibleEmployees,
                assignedEmployees: process.assignedEmployees,
                assignedCount,
                staffingGap,
                status: staffingGap === 0
                    ? "fulfilled"
                    : "understaffed"
            };
        });

        monthlyRoster.push({
            date: day.date,
            assignments: finalRoster
        });
    }

    return {
        year,
        month,
        totalDays: dates.length,
        monthlyRoster
    };
};
