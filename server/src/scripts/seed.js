
import { db } from "../config/db.js";
import { eq } from "drizzle-orm";
import { employeeAssign } from "../model/brandProcessSchema.ts";
import { brands, processes } from "../model/brandSchema.ts";
import { employees, pods } from "../model/employeeSchema.ts";
import { brandProcesses } from "../model/brandProcessSchema.ts";
import { operatingRules } from "../model/operatingSchema.ts";
import { employeeWeeklyOffs } from "../model/employeeSchema.ts";
import { employeeAvailability } from "../model/employeeSchema.ts";
import { calendarExceptions } from "../model/calendarSchema.ts";
// --------------------
// 1. Initial data
// --------------------
const weeklyOffDays = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const availabilityData = [
  { email: "employee1@example.com", date: "2026-12-28", type: "planned_leave", reason: "Personal leave" },
  { email: "employee4@example.com", date: "2026-12-29", type: "comp_off", reason: "Compensatory off" },
  { email: "employee8@example.com", date: "2026-12-30", type: "planned_leave", reason: "Family event" },
  { email: "employee12@example.com", date: "2026-12-31", type: "sick_leave", reason: "Sick leave" },
  { email: "employee16@example.com", date: "2026-12-28", type: "planned_leave", reason: "Personal leave" },
  { email: "employee20@example.com", date: "2026-12-29", type: "comp_off", reason: "Compensatory off" },
  { email: "employee24@example.com", date: "2026-12-30", type: "planned_leave", reason: "Personal leave" },
  { email: "employee28@example.com", date: "2026-12-31", type: "sick_leave", reason: "Sick leave" },
];
const brandData = [
  "Brand A", "Brand B", "Brand C", "Brand D",
  "Brand E", "Brand F", "Brand G", "Brand H",
];

const processData = [
  "Customer Support",
  "Abandoned Cart Conversion",
  "Retention",
  "NDR",
];

const podData = [
  "Pod Alpha",
  "Pod Beta",
  "Pod Gamma",
  "Pod Delta",
  "Pod Epsilon",
];

const employeeNames = [
  "Ayesha Khan", "Ali Ahmed", "Zara Shaikh",
  "Sameer Patel", "Fatima Sheikh", "Omar Khan",
  "Sara Mehta", "Rehan Ansari", "Hiba Shaikh",
  "Arman Shah", "Mariam Khan", "Danish Patel",
  "Noor Siddiqui", "Ibrahim Shaikh", "Sana Khan",
  "Rayyan Ahmed", "Amina Patel", "Faizan Shaikh",
  "Inaya Khan", "Hamza Ansari", "Zoya Mehta",
  "Yusuf Khan", "Mahira Shaikh", "Kabir Shah",
  "Alisha Patel", "Taha Ahmed", "Saira Khan",
  "Aariz Shaikh", "Rida Ansari", "Saad Mehta",
];

const brandProcessData = [
  { brand: "Brand A", process: "Customer Support", minimumStaff: 2 },
  { brand: "Brand A", process: "NDR", minimumStaff: 1 },
  { brand: "Brand B", process: "Customer Support", minimumStaff: 1 },
  { brand: "Brand B", process: "Retention", minimumStaff: 2 },
  { brand: "Brand C", process: "Customer Support", minimumStaff: 1 },
  { brand: "Brand C", process: "Abandoned Cart Conversion", minimumStaff: 1 },
  { brand: "Brand D", process: "Abandoned Cart Conversion", minimumStaff: 2 },
  { brand: "Brand D", process: "Retention", minimumStaff: 1 },
  { brand: "Brand E", process: "Customer Support", minimumStaff: 1 },
  { brand: "Brand F", process: "NDR", minimumStaff: 2 },
  { brand: "Brand G", process: "Retention", minimumStaff: 1 },
  { brand: "Brand H", process: "Customer Support", minimumStaff: 2 },
];

const employeeAssignmentData = [
  { employee: "employee1@example.com", brand: "Brand A", process: "Customer Support" },
  { employee: "employee2@example.com", brand: "Brand A", process: "Customer Support" },
  { employee: "employee3@example.com", brand: "Brand A", process: "Customer Support" },

  { employee: "employee4@example.com", brand: "Brand A", process: "NDR" },
  { employee: "employee5@example.com", brand: "Brand A", process: "NDR" },

  { employee: "employee6@example.com", brand: "Brand B", process: "Customer Support" },
  { employee: "employee7@example.com", brand: "Brand B", process: "Customer Support" },

  { employee: "employee8@example.com", brand: "Brand B", process: "Retention" },
  { employee: "employee9@example.com", brand: "Brand B", process: "Retention" },
  { employee: "employee10@example.com", brand: "Brand B", process: "Retention" },

  { employee: "employee11@example.com", brand: "Brand C", process: "Customer Support" },
  { employee: "employee12@example.com", brand: "Brand C", process: "Customer Support" },

  { employee: "employee13@example.com", brand: "Brand C", process: "Abandoned Cart Conversion" },
  { employee: "employee14@example.com", brand: "Brand C", process: "Abandoned Cart Conversion" },

  { employee: "employee15@example.com", brand: "Brand D", process: "Abandoned Cart Conversion" },
  { employee: "employee16@example.com", brand: "Brand D", process: "Abandoned Cart Conversion" },
  { employee: "employee17@example.com", brand: "Brand D", process: "Abandoned Cart Conversion" },

  { employee: "employee18@example.com", brand: "Brand D", process: "Retention" },
  { employee: "employee19@example.com", brand: "Brand D", process: "Retention" },

  { employee: "employee20@example.com", brand: "Brand E", process: "Customer Support" },
  { employee: "employee21@example.com", brand: "Brand E", process: "Customer Support" },

  { employee: "employee22@example.com", brand: "Brand F", process: "NDR" },
  { employee: "employee23@example.com", brand: "Brand F", process: "NDR" },
  { employee: "employee24@example.com", brand: "Brand F", process: "NDR" },

  { employee: "employee25@example.com", brand: "Brand G", process: "Retention" },
  { employee: "employee26@example.com", brand: "Brand G", process: "Retention" },

  { employee: "employee27@example.com", brand: "Brand H", process: "Customer Support" },
  { employee: "employee28@example.com", brand: "Brand H", process: "Customer Support" },
  { employee: "employee29@example.com", brand: "Brand H", process: "Customer Support" },
];
const operatingPatterns = [
  { brand: "Brand A", process: "Customer Support", days: "daily" },
  { brand: "Brand A", process: "NDR", days: "sixDays" },
  { brand: "Brand B", process: "Customer Support", days: "daily" },
  { brand: "Brand B", process: "Retention", days: "weekdays" },
  { brand: "Brand C", process: "Customer Support", days: "sixDays" },
  { brand: "Brand C", process: "Abandoned Cart Conversion", days: "daily" },
  { brand: "Brand D", process: "Abandoned Cart Conversion", days: "daily" },
  { brand: "Brand D", process: "Retention", days: "weekdays" },
  { brand: "Brand E", process: "Customer Support", days: "sixDays" },
  { brand: "Brand F", process: "NDR", days: "daily" },
  { brand: "Brand G", process: "Retention", days: "weekdays" },
  { brand: "Brand H", process: "Customer Support", days: "daily" },
];

const dayPatterns = {
  daily: [
    "monday", "tuesday", "wednesday", "thursday",
    "friday", "saturday", "sunday",
  ],
  sixDays: [
    "monday", "tuesday", "wednesday", "thursday",
    "friday", "saturday",
  ],
  weekdays: [
    "monday", "tuesday", "wednesday", "thursday", "friday",
  ],
};
const holidayData = [
  {
    brand: "Brand A",
    process: "Customer Support",
    date: "2026-12-25",
    name: "Christmas",
    isOperating: false,
    minimumStaff: 0,
  },
  {
    brand: "Brand B",
    process: "Retention",
    date: "2026-12-25",
    name: "Christmas",
    isOperating: false,
    minimumStaff: 0,
  },
  {
    brand: "Brand C",
    process: "Customer Support",
    date: "2026-12-25",
    name: "Christmas",
    isOperating: true,
    minimumStaff: 1,
  },
  {
    brand: "Brand F",
    process: "NDR",
    date: "2026-12-31",
    name: "Year End",
    isOperating: true,
    minimumStaff: 1,
  },
];
// --------------------
// 2. Seed function
// --------------------

async function seed() {
  try {
    await db.transaction(async (tx) => {

      // Insert brands if they don't exist
      await tx
        .insert(brands)
        .values(brandData.map((name) => ({ name })))
        .onConflictDoNothing();

      const allBrands = await tx.select().from(brands);

      const brandIdMap = Object.fromEntries(
        allBrands.map((brand) => [brand.name, brand.id])
      );

      // Insert processes if they don't exist
      await tx
        .insert(processes)
        .values(processData.map((name) => ({ name })))
        .onConflictDoNothing();

      const allProcesses = await tx.select().from(processes);

      const processIdMap = Object.fromEntries(
        allProcesses.map((process) => [process.name, process.id])
      );

      // Insert pods if they don't exist
      await tx
        .insert(pods)
        .values(podData.map((name) => ({ name })))
        .onConflictDoNothing();

      const allPods = await tx.select().from(pods);

      const podIdMap = Object.fromEntries(
        allPods.map((pod) => [pod.name, pod.id])
      );

      // Insert employees if they don't exist
      const employeeValues = employeeNames.map((name, index) => ({
        name,
        email: `employee${index + 1}@example.com`,
        podId: podIdMap[podData[Math.floor(index / 6)]],
      }));

      await tx
        .insert(employees)
        .values(employeeValues)
        .onConflictDoNothing();
      const allEmployees = await tx.select().from(employees);

      const weeklyOffValues = employeeNames.map((name, index) => {
        const employee = allEmployees.find(
          (item) => item.email === `employee${index + 1}@example.com`
        );

        if (!employee) {
          throw new Error(`Employee not found: ${name}`);
        }

        return {
          employeeId: employee.id,
          dayOfWeek: weeklyOffDays[index % weeklyOffDays.length],
        };
      });

      await tx
        .insert(employeeWeeklyOffs)
        .values(weeklyOffValues)
        .onConflictDoNothing();

      console.log("Weekly offs:", weeklyOffValues.length);


      const employeeIdMap = Object.fromEntries(
        allEmployees.map((employee) => [employee.email, employee.id])
      );

      // Assign one lead to each pod if it doesn't already have one
      for (let i = 0; i < podData.length; i++) {
        const podId = podIdMap[podData[i]];
        const leadEmail = `employee${i * 6 + 1}@example.com`;
        const leadId = employeeIdMap[leadEmail];

        await tx
          .update(pods)
          .set({ leadEmployeeId: leadId })
          .where(eq(pods.id, podId));
      }

      // Create brand-process combinations using actual IDs
      const brandProcessValues = brandProcessData.map((item) => ({
        brandId: brandIdMap[item.brand],
        processId: processIdMap[item.process],
        minimumStaff: item.minimumStaff,
      }));

      await tx
        .insert(brandProcesses)
        .values(brandProcessValues)
        .onConflictDoNothing();

      const allBrandProcesses = await tx.select().from(brandProcesses);

      const brandProcessIdMap = Object.fromEntries(
        allBrandProcesses.map((item) => [
          `${item.brandId}-${item.processId}`,
          item.id,
        ])
      );

      const assignmentValues = employeeAssignmentData.map((item) => {
        const employeeId = employeeIdMap[item.employee];
        const brandId = brandIdMap[item.brand];
        const processId = processIdMap[item.process];

        const brandProcessId = brandProcessIdMap[
          `${brandId}-${processId}`
        ];

        if (!employeeId || !brandProcessId) {
          throw new Error(`Invalid assignment: ${JSON.stringify(item)}`);
        }

        return { employeeId, brandProcessId };
      });

      await tx
        .insert(employeeAssign)
        .values(assignmentValues)
        .onConflictDoNothing();

      const operatingRuleValues = operatingPatterns.flatMap((pattern) => {
        const brandId = brandIdMap[pattern.brand];
        const processId = processIdMap[pattern.process];

        const brandProcess = allBrandProcesses.find(
          (item) =>
            item.brandId === brandId &&
            item.processId === processId
        );

        if (!brandProcess) {
          throw new Error(
            `Brand-process not found: ${pattern.brand} - ${pattern.process}`
          );
        }

        const days = dayPatterns[pattern.days];

        return Array.from({ length: 7 }, (_, index) => {
          const dayOfWeek = [
            "monday", "tuesday", "wednesday", "thursday",
            "friday", "saturday", "sunday",
          ][index];

          const isOperating = days.includes(dayOfWeek);

          return {
            brandProcessId: brandProcess.id,
            dayOfWeek,
            isOperating,
            minimumStaff: isOperating ? brandProcess.minimumStaff : 0,
          };
        });
      });

      await tx
        .insert(operatingRules)
        .values(operatingRuleValues)
        .onConflictDoNothing();

      const availabilityValues = availabilityData.map((item) => {
        const employee = allEmployees.find(
          (emp) => emp.email === item.email
        );

        if (!employee) {
          throw new Error(`Employee not found: ${item.email}`);
        }

        return {
          employeeId: employee.id,
          date: item.date,
          availabilityType: item.type,
          reason: item.reason,
        };
      });

      await tx
        .insert(employeeAvailability)
        .values(availabilityValues)
        .onConflictDoNothing();
      const holidayValues = holidayData.map((item) => {
        const brandId = brandIdMap[item.brand];
        const processId = processIdMap[item.process];

        const brandProcess = allBrandProcesses.find(
          (bp) =>
            bp.brandId === brandId &&
            bp.processId === processId
        );

        if (!brandProcess) {
          throw new Error(
            `Brand-process not found: ${item.brand} - ${item.process}`
          );
        }

        return {
          brandProcessId: brandProcess.id,
          date: item.date,
          name: item.name,
          isOperating: item.isOperating,
          minimumStaff: item.minimumStaff,
        };
      });

      await tx
        .insert(calendarExceptions)
        .values(holidayValues)
        .onConflictDoNothing();

      console.log("Calendar exceptions:", holidayValues.length);
      console.log("Availability records:", availabilityValues.length);
      console.log("Operating rules:", operatingRuleValues.length);
      console.log("Assignments:", assignmentValues.length);
      console.log("Brands:", allBrands.length);
      console.log("Processes:", allProcesses.length);
      console.log("Pods:", allPods.length);
      console.log("Employees:", allEmployees.length);
      console.log("Brand-process combinations:", brandProcessValues.length);
    });

    console.log("Seed completed successfully.");

  } catch (error) {
    console.error("Seed failed:", error);
    process.exitCode = 1;

  } finally {
    await db.$client.end();
  }
}

seed();
