import { and, eq, gte, lte } from "drizzle-orm";

import { db } from "../config/db";
import { brandProcesses } from "../model/brandProcessSchema";
import { brands, processes } from "../model/brandSchema";
import { calendarExceptions } from "../model/calendarSchema";
import { operatingRules } from "../model/operatingSchema";

import {
    generateMonthly,
} from "./rosterGeneration";
import {
    prepareScheduling,
    findBestAllocation
} from "./rosterScheduling";
import { buildDailyRequirements } from "./buildRoster";


export const generateMonthlyRoster = async (year, month) => {

    const { dates, firstDay, lastDay } =
        generateMonthly(year, month);

    // 1. Fetch all brand-process operating rules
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

    // 2. Fetch exceptions for this month
    const exceptions = await db.select()
        .from(calendarExceptions)
        .where(
            and(
                gte(calendarExceptions.date, firstDay),
                lte(calendarExceptions.date, lastDay)
            )
        );

    // 3. Resolve requirements for every date
    const dailyRequirements = buildDailyRequirements(
        dates,
        rules,
        exceptions
    );

    // 4. Allocate employees for each date
    const monthlyRoster = [];

    for (const day of dailyRequirements) {

        const schedulingData = await prepareScheduling(
            day.requirements,
            day.date
        );

        const allocation = findBestAllocation(schedulingData);

        const finalRoster = allocation.map((process) => {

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