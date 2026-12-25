import { Router } from "express";
import { brandRoutes } from "./brandRoutes";
import { rosterRoutes } from "./rosterRoutes";
import { processRoutes } from "./processRoutes";
import { employeeRoutes } from "./employeeRoutes";
const indexRoutes=Router();
indexRoutes.use("/roster",rosterRoutes)
indexRoutes.use("/brands", brandRoutes);
indexRoutes.use("/employees", employeeRoutes);
indexRoutes.use("/processes", processRoutes);
export default indexRoutes;