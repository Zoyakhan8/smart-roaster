import { Router } from "express";
import { allocateEmp } from "../controller/rosterScheduling";
import { allocateMonthlyRoster } from "../controller/rosterScheduling";
import { getConflicts, getRoster } from "../controller/retriveal";
import { reassignEmployee } from "../controller/manaualRoster";
export const rosterRoutes = Router();
rosterRoutes.get("/dashboard", getRoster);
rosterRoutes.get("/conflicts", getConflicts);
rosterRoutes.patch(
    "/entries/:entryId/employee",
    reassignEmployee
);
rosterRoutes.post("/monthly", allocateMonthlyRoster);