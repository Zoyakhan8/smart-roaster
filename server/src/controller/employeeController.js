import { eq, desc } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../config/db.js";

import {
    employees,
    pods,
    employeeWeeklyOffs,
    employeeAvailability,
} from "../model/employeeSchema.ts";

import { employeeAssign, brandProcesses } from "../model/brandProcessSchema.ts";
import { brands, processes } from "../model/brandSchema.ts";
import { rosterEntries } from "../model/rosterSchema.ts";

const podLead = alias(employees, "pod_lead");

export const getEmployees = async (req, res) => {
    try {
        const [
            employeeRows,
            weeklyOffRows,
            availabilityRows,
            eligibilityRows,
            rosterRows,
        ] = await Promise.all([
            db
                .select({
                    id: employees.id,
                    name: employees.name,
                    email: employees.email,
                    isActive: employees.isActive,
                    podId: pods.id,
                    podName: pods.name,
                    podLeadId: podLead.id,
                    podLeadName: podLead.name,
                })
                .from(employees)
                .leftJoin(pods, eq(employees.podId, pods.id))
                .leftJoin(podLead, eq(pods.leadEmployeeId, podLead.id)),

            db
                .select()
                .from(employeeWeeklyOffs),

            db
                .select()
                .from(employeeAvailability)
                .orderBy(desc(employeeAvailability.date)),

            db
                .select({
                    employeeId: employeeAssign.employeeId,
                    brandProcessId: brandProcesses.id,
                    brandName: brands.name,
                    processName: processes.name,
                    minimumStaff: brandProcesses.minimumStaff,
                })
                .from(employeeAssign)
                .innerJoin(
                    brandProcesses,
                    eq(employeeAssign.brandProcessId, brandProcesses.id)
                )
                .innerJoin(brands, eq(brandProcesses.brandId, brands.id))
                .innerJoin(processes, eq(brandProcesses.processId, processes.id)),

            db
                .select({
                    id: rosterEntries.id,
                    employeeId: rosterEntries.employeeId,
                    date: rosterEntries.date,
                    status: rosterEntries.status,
                    brandName: brands.name,
                    processName: processes.name,
                })
                .from(rosterEntries)
                .innerJoin(
                    brandProcesses,
                    eq(rosterEntries.brandProcessId, brandProcesses.id)
                )
                .innerJoin(brands, eq(brandProcesses.brandId, brands.id))
                .innerJoin(processes, eq(brandProcesses.processId, processes.id))
                .orderBy(desc(rosterEntries.date)),
        ]);

        const result = employeeRows.map((employee) => {
            const weeklyOffs = weeklyOffRows
                .filter((item) => item.employeeId === employee.id)
                .map((item) => item.dayOfWeek);

            const availability = availabilityRows
                .filter((item) => item.employeeId === employee.id);

            const eligibleProcesses = eligibilityRows
                .filter((item) => item.employeeId === employee.id);

            const history = rosterRows
                .filter((item) => item.employeeId === employee.id);

            return {
                ...employee,
                weeklyOffs,
                availability,
                eligibleProcesses,
                rosterSummary: {
                    total: history.length,
                    scheduled: history.filter((item) => item.status === "scheduled").length,
                    completed: history.filter((item) => item.status === "completed").length,
                    absent: history.filter((item) => item.status === "absent").length,
                },
                recentRoster: history.slice(0, 10),
            };
        });

        res.json({
            success: true,
            count: result.length,
            employees: result,
        });
    } catch (error) {
        console.error("Get employees error:", error);

        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};