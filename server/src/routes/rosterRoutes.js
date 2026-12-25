import { Router } from "express";
import { allocateEmp } from "../controller/rosterScheduling";
import { allocateMonthlyRoster } from "../controller/rosterScheduling";
import { getConflicts, getRoster } from "../controller/retriveal";
import { createManualAssignment, getManualOptions, reassignEmployee } from "../controller/manaualRoster";
import { getMonthStatus, publishMonthlyRoster, unpublishMonthlyRoster } from "../controller/rosterPublication";
export const rosterRoutes = Router();
rosterRoutes.get("/dashboard", getRoster);
rosterRoutes.get("/conflicts", getConflicts);
rosterRoutes.patch(
    "/entries/:entryId/employee",
    reassignEmployee
);
rosterRoutes.post("/monthly", allocateMonthlyRoster);
rosterRoutes.get("/month-status", getMonthStatus);
rosterRoutes.post("/publish", publishMonthlyRoster);
rosterRoutes.post("/unpublish", unpublishMonthlyRoster);
rosterRoutes.post("/entries", createManualAssignment);
rosterRoutes.get("/manual-options", getManualOptions);