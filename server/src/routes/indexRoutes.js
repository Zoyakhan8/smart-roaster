import { Router } from "express";
import { rosterRoutes } from "./rosterRoutes";
const indexRoutes=Router();
indexRoutes.use("/roster",rosterRoutes)
export default indexRoutes;