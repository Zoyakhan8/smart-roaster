import { and, eq, gte, lte, ne } from "drizzle-orm";
import { db } from "../config/db";
import { brandProcesses, employeeAssign } from "../model/brandProcessSchema";
import { brands, processes } from "../model/brandSchema";
import { calendarExceptions } from "../model/calendarSchema";
import { operatingRules } from "../model/operatingSchema";
import { employeeAvailability, employees, employeeWeeklyOffs } from "../model/employeeSchema";

export const generateMonthly = (year, month) => {
    const numericYear = Number(year);
    const numericMonth = Number(month);

    if (
        !Number.isInteger(numericYear) ||
        !Number.isInteger(numericMonth) ||
        numericYear < 2000 ||
        numericMonth < 1 ||
        numericMonth > 12
    ) {
        throw new Error("Invalid year or month");
    }

    const firstDay = new Date(numericYear, numericMonth - 1, 1);
    const lastDay = new Date(numericYear, numericMonth, 0);

    const formatDate = (date) => {
        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");
    };

    const dates = [];

    for (let i = 1; i <= lastDay.getDate(); i++) {
        dates.push(formatDate(new Date(numericYear, numericMonth - 1, i)));
    }

    return {
        dates,
        firstDay: formatDate(firstDay),
        lastDay: formatDate(lastDay)
    };
};
export const getMonthlyRequirements = async (req, res) => {
    try {
        const { year, month } = req.body;
        console.log("1. Controller started");

        const { dates, firstDay, lastDay } =
            generateMonthly(year, month);

        console.log("2. Dates generated", firstDay, lastDay);

        const rules = await db.select({
            brandProcessId: brandProcesses.id,
            brand: brands.name,
            process: processes.name,
            defaultMinimumStaff: brandProcesses.minimumStaff,
            dayOfWeek: operatingRules.dayOfWeek,
            isOperating: operatingRules.isOperating,
            minimumStaff: operatingRules.minimumStaff
        })
            .from(operatingRules)
            .innerJoin(
                brandProcesses,
                eq(operatingRules.brandProcessId, brandProcesses.id)
            )
            .innerJoin(
                brands,
                eq(brands.id, brandProcesses.brandId)
            )
            .innerJoin(
                processes,
                eq(processes.id, brandProcesses.processId)
            );

        console.log("3. Rules fetched:", rules.length);

        const exceptions = await db
            .select()
            .from(calendarExceptions)
            .where(
                and(
                    gte(calendarExceptions.date, firstDay),
                    lte(calendarExceptions.date, lastDay)
                )
            );

        console.log("4. Exceptions fetched:", exceptions.length);


        return res.status(200).json({
            success: true,
            dates,
            rules,
            exceptions,
            rulesCount: rules.length,
            exceptionsCount: exceptions.length
        });

    } catch (error) {
        console.error("Roster requirements error:", error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

export const getAvailableEmployee = async (brandProcessesId, date) => {
    try {
        const weekConversion = {
            0: "sunday",
            1: "monday",
            2: "tuesday",
            3: "wednesday",
            4: "thursday",
            5: "friday",
            6: "saturday",
        };

        const dayOfWeek = weekConversion[date.getDay()];
        const eligibleEmployee = await db.select({
            brandProcessId: employeeAssign.brandProcessId,
            employeeId: employees.id,
            employeeName: employees.name,
            brand: brands.name,
            process: processes.name,
        })
            .from(employeeAssign)
            .innerJoin(
                employees,
                eq(employees.id, employeeAssign.employeeId)
            )
            .innerJoin(
                brandProcesses,
                eq(brandProcesses.id, employeeAssign.brandProcessId)
            )
            .innerJoin(
                brands,
                eq(brands.id, brandProcesses.brandId)
            )
            .innerJoin(
                processes,
                eq(processes.id, brandProcesses.processId)
            )
            .where(
                and(
                    eq(employeeAssign.brandProcessId, brandProcessesId),
                    eq(employees.isActive, true)
                )
            );

        if (eligibleEmployee.length === 0) {
            return [];
        }

        const employeeIds = eligibleEmployee.map(
            emp => emp.employeeId
        );
        const dateUnavailable = await db.select({
            employeeId: employeeAvailability.employeeId
        })
            .from(employeeAvailability)
            .where(
                and(
                    inArray(employeeAvailability.employeeId, employeeIds),
                    eq(employeeAvailability.date, date)
                )
            );

        const weeklyOff = await db.select({
            employeeId: employeeWeeklyOffs.employeeId
        })
            .from(employeeWeeklyOffs)
            .where(
                and(
                    inArray(employeeWeeklyOffs.employeeId, employeeIds),
                    eq(employeeWeeklyOffs.dayOfWeek, dayOfWeek)
                )
            );

        const unavailableIds = new Set(
            dateUnavailable.map(emp => emp.employeeId)
        );

        const weeklyOffIds = new Set(
            weeklyOff.map(emp => emp.employeeId)
        );

        const availableEmployee = eligibleEmployee.filter(emp => {
            return !unavailableIds.has(emp.employeeId) &&
                !weeklyOffIds.has(emp.employeeId);
        });

        return availableEmployee;

    } catch (error) {
        console.error("Error fetching available employees:", error);
        throw error;
    }
};
export const getOperatingRequirements = async (date) => {
    const weekConversion = {
        0: "sunday",
        1: "monday",
        2: "tuesday",
        3: "wednesday",
        4: "thursday",
        5: "friday",
        6: "saturday",
    };
    const dayOfWeek = weekConversion[date.getDay()];
    const operates = [];
    const findOperates = await db.select({
        brandProcessId: operatingRules.brandProcessId,
        minimumStaff: operatingRules.minimumStaff,
    })
        .from(operatingRules)
        .where(
            and(
                eq(operatingRules.isOperating, true),
                eq(operatingRules.dayOfWeek, dayOfWeek)
            )
        )
    for (const brandp of findOperates) {
        const brandProcess = await db.select({
            brandProcessesId: brandProcesses.id,
            brands: brands.name,
            process: processes.name,
            minimumStaff: brandp.minimumStaff
        }).from(brandProcesses)
            .innerJoin(
                brands,
                eq(brands.id, brandProcesses.brandId)
            )
            .innerJoin(
                processes,
                eq(processes.id, brandProcesses.processId)
            )
            .where(
                eq(brandp.id, brandProcesses.id)
            )
        operates.push({
            brandProcessesId: brandProcess.id,
            brands: brandProcess.name,
            process: brandProcess.name,
            minimumStaff: brandProcess.minimumStaff
        })
    }
    return operates
}