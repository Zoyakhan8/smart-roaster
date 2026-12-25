import { Router } from "express";
import { brandRoutes } from "./brandRoutes.js";
import { rosterRoutes } from "./rosterRoutes.js";
import { processRoutes } from "./processRoutes.js";
import { employeeRoutes } from "./employeeRoutes.js";
const indexRoutes=Router();
indexRoutes.use("/roster",rosterRoutes)
indexRoutes.use("/brands", brandRoutes);
indexRoutes.use("/employees", employeeRoutes);
indexRoutes.use("/processes", processRoutes);
export default indexRoutes;