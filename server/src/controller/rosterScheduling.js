import { and, eq } from "drizzle-orm";
import { generateMonthlyRoster } from "./monthlyRoster.js";
import { getAvailableEmployee, getOperatingRequirements } from "./rosterGeneration.js";
import { saveMonthlyRoster } from "./saveRoster.js";
import { monthlyRosters } from "../model/monthyRosterSchema.ts";
import { db } from "../config/db.js";
// PHASE 1: Prepare scheduling data
export const prepareScheduling = async (
    requirements,
    date,
    manualAssignments = []
) => {
    const occupiedEmployeeIds = new Set(
        manualAssignments.map(item => item.employeeId)
    );

    return Promise.all(
        requirements.map(async (requirement) => {
            const eligibleEmployees = await getAvailableEmployee(
                requirement.brandProcessId,
                date
            );

            const fixedAssignments = manualAssignments.filter(
                item =>
                    item.brandProcessId === requirement.brandProcessId
            );

            // Keep fixed employees even if their availability changed
            // after the manager manually assigned them.
            const assignedEmployees = fixedAssignments.map(fixed => {
                return (
                    eligibleEmployees.find(
                        employee =>
                            employee.employeeId === fixed.employeeId
                    ) || {
                        employeeId: fixed.employeeId,
                        employeeName: fixed.employeeName
                    }
                );
            });

            const fixedIds = new Set(
                assignedEmployees.map(employee => employee.employeeId)
            );

            // Employees already manually assigned anywhere that day
            // cannot be allocated to another process.
            const availableEmployees = eligibleEmployees.filter(
                employee =>
                    !occupiedEmployeeIds.has(employee.employeeId) &&
                    !fixedIds.has(employee.employeeId)
            );

            const remainingRequired = Math.max(
                0,
                requirement.minimumStaff - assignedEmployees.length
            );

            return {
                brandProcessId: requirement.brandProcessId,
                brand: requirement.brand,
                process: requirement.process,
                minimumStaff: requirement.minimumStaff,
                eligibleEmployees,
                availableEmployees,
                assignedEmployees,
                flexibility:
                    availableEmployees.length - remainingRequired
            };
        })
    );
};
// PHASE 2: Generate employee combinations
const getCombinations = (employees, count) => {
    const result = [];

    const generate = (start, current) => {
        if (current.length === count) {
            result.push([...current]);
            return;
        }

        for (let i = start; i < employees.length; i++) {
            current.push(employees[i]);

            generate(i + 1, current);

            current.pop();
        }
    };

    generate(0, []);

    return result;
};
// PHASE 3: Find the best allocation
export const findBestAllocation = (schedulingData) => {
    let bestAllocation = [];
    let bestFulfilled = -1;
    let bestAssigned = -1;

    const processes = [...schedulingData].sort(
        (a, b) => a.flexibility - b.flexibility
    );

    // Reserve all manually assigned employees before searching.
    const initiallyAssigned = new Set();

    processes.forEach(process => {
        process.assignedEmployees.forEach(employee => {
            initiallyAssigned.add(employee.employeeId);
        });
    });

    const getCombinations = (employees, count) => {
        const result = [];

        const generate = (start, current) => {
            if (current.length === count) {
                result.push([...current]);
                return;
            }

            for (let i = start; i < employees.length; i++) {
                current.push(employees[i]);
                generate(i + 1, current);
                current.pop();
            }
        };

        generate(0, []);
        return result;
    };

    const search = (index, assignedEmployees, allocation) => {
        const fulfilledSoFar = allocation.filter(
            item =>
                item.assignedEmployees.length >= item.minimumStaff
        ).length;

        const maximumPossibleFulfilled =
            fulfilledSoFar + processes.length - index;

        if (maximumPossibleFulfilled < bestFulfilled) {
            return;
        }

        if (index === processes.length) {
            const fulfilled = fulfilledSoFar;

            const assigned = allocation.reduce(
                (total, item) =>
                    total + item.assignedEmployees.length,
                0
            );

            if (
                fulfilled > bestFulfilled ||
                (
                    fulfilled === bestFulfilled &&
                    assigned > bestAssigned
                )
            ) {
                bestFulfilled = fulfilled;
                bestAssigned = assigned;

                bestAllocation = allocation.map(item => ({
                    ...item,
                    assignedEmployees: [...item.assignedEmployees]
                }));
            }

            return;
        }

        const currentProcess = processes[index];

        const fixedEmployees = currentProcess.assignedEmployees;

        const remainingRequired = Math.max(
            0,
            currentProcess.minimumStaff - fixedEmployees.length
        );

        const availableEmployees =
            currentProcess.availableEmployees.filter(
                employee =>
                    !assignedEmployees.has(employee.employeeId)
            );

        const maxEmployees = Math.min(
            remainingRequired,
            availableEmployees.length
        );

        for (let count = 0; count <= maxEmployees; count++) {
            const combinations = getCombinations(
                availableEmployees,
                count
            );

            for (const combination of combinations) {
                const nextAssigned = new Set(assignedEmployees);

                combination.forEach(employee => {
                    nextAssigned.add(employee.employeeId);
                });

                search(
                    index + 1,
                    nextAssigned,
                    [
                        ...allocation,
                        {
                            ...currentProcess,
                            assignedEmployees: [
                                ...fixedEmployees,
                                ...combination
                            ]
                        }
                    ]
                );
            }
        }
    };

    search(0, initiallyAssigned, []);

    const allocationById = new Map(
        bestAllocation.map(item => [
            item.brandProcessId,
            item
        ])
    );

    return schedulingData.map(
        process => allocationById.get(process.brandProcessId)
    );
};
// PHASE 4: Controller
export const allocateEmp = async (req, res) => {
    try {
        const { date } = req.body;

        const operates = await getOperatingRequirements(date);

        const schedulingData = await prepareScheduling(
            operates,
            date
        );
        if (schedulingData.length === 0) {
            return res.status(200).json({
                success: true,
                message: "No operating processes found",
                assignments: []
            });
        }
        const bestAllocation = findBestAllocation(schedulingData);

        // Calculate final staffing gaps
        const finalRoster = bestAllocation.map((process) => {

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
                eligibleEmployees: process.eligibleEmployees, // ADD THIS
                assignedEmployees: process.assignedEmployees,
                assignedCount,
                staffingGap,
                status: staffingGap === 0
                    ? "fulfilled"
                    : "understaffed"
            };
        });
        console.log(finalRoster)
        return res.status(200).json({
            success: true,
            date,
            assignments: finalRoster
        });

    } catch (error) {
        console.error("Roster generation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate roster"
        });
    }
};
export const allocateMonthlyRoster = async (req, res) => {
    try {
        const year = Number(req.body.year);
        const month = Number(req.body.month);

        if (
            !Number.isInteger(year) ||
            year < 2020 ||
            year > 2100 ||
            !Number.isInteger(month) ||
            month < 1 ||
            month > 12
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid year and month are required."
            });
        }
        const [monthRecord] = await db
            .select()
            .from(monthlyRosters)
            .where(
                and(
                    eq(monthlyRosters.year, year),
                    eq(monthlyRosters.month, month)
                )
            )
            .limit(1);

        if (monthRecord?.status === "published") {
            return res.status(423).json({
                success: false,
                message: "This month's roster is published. Unpublish it before regenerating."
            });
        }
        const result = await generateMonthlyRoster(year, month);

        const saved = await saveMonthlyRoster(
            result.monthlyRoster,
            year,
            month
        );

        return res.status(200).json({
            success: true,
            ...result,
            saved
        });

    } catch (error) {
        console.error("Monthly roster error:", error);
        if (error.code === "ROSTER_MONTH_PUBLISHED") {
            return res.status(423).json({
                success: false,
                message: error.message
            });
        }
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message:
                    "Generation conflicts with a preserved manual assignment. " +
                    "The scheduler must account for existing manual assignments."
            });
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to generate monthly roster."
        });
    }
};
