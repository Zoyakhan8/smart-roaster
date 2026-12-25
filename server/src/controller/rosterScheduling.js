
import { generateMonthlyRoster } from "./monthlyRoster";
import { getAvailableEmployee, getOperatingRequirements } from "./rosterGeneration";
import { saveMonthlyRoster } from "./saveRoster";
// PHASE 1: Prepare scheduling data
export const prepareScheduling = async (requirements, date) => {
    const schedulingData = await Promise.all(
        requirements.map(async (requirement) => {
            const eligibleEmployees = await getAvailableEmployee(
                requirement.brandProcessId,
                date
            );

            return {
                brandProcessId: requirement.brandProcessId,
                brand: requirement.brand,
                process: requirement.process,
                minimumStaff: requirement.minimumStaff,
                eligibleEmployees,
                assignedEmployees: [],
                flexibility:
                    eligibleEmployees.length - requirement.minimumStaff,
            };
        })
    );

    return schedulingData;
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

    // Prioritize processes with the lowest flexibility
    const processes = [...schedulingData].sort(
        (a, b) => a.flexibility - b.flexibility
    );

    const search = (index, assignedEmployees, allocation) => {

        // Branch-and-bound: prune if this branch cannot
        // match the best number of fulfilled processes.
        const fulfilledSoFar = allocation.filter(
            (item) =>
                item.assignedEmployees.length >= item.minimumStaff
        ).length;

        const maximumPossibleFulfilled =
            fulfilledSoFar + (processes.length - index);

        if (maximumPossibleFulfilled < bestFulfilled) {
            return;
        }

        // All processes have been considered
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

                bestAllocation = allocation.map((item) => ({
                    ...item,
                    assignedEmployees: [...item.assignedEmployees]
                }));
            }

            return;
        }

        const currentProcess = processes[index];

        // Exclude employees already allocated elsewhere
        const availableEmployees =
            currentProcess.eligibleEmployees.filter(
                (employee) =>
                    !assignedEmployees.has(employee.employeeId)
            );

        // Generate all possible assignment sizes,
        // including partial staffing and zero employees
        const maxEmployees = Math.min(
            currentProcess.minimumStaff,
            availableEmployees.length
        );

        for (let count = 0; count <= maxEmployees; count++) {

            const combinations = getCombinations(
                availableEmployees,
                count
            );

            for (const combination of combinations) {

                const nextAssigned = new Set(assignedEmployees);

                combination.forEach((employee) => {
                    nextAssigned.add(employee.employeeId);
                });

                search(
                    index + 1,
                    nextAssigned,
                    [
                        ...allocation,
                        {
                            ...currentProcess,
                            assignedEmployees: combination
                        }
                    ]
                );
            }
        }
    };

    search(0, new Set(), []);

    // Restore original process order for the response
    const allocationById = new Map(
        bestAllocation.map((item) => [
            item.brandProcessId,
            item
        ])
    );

    return schedulingData.map(
        (process) => allocationById.get(process.brandProcessId)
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
        const { year, month } = req.body;

        const result = await generateMonthlyRoster(year, month);

        const saved = await saveMonthlyRoster(
            result.monthlyRoster
        );

        return res.status(200).json({
            success: true,
            ...result,
            saved
        });

    } catch (error) {
        console.error("Monthly roster error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
