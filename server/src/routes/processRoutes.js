import { Router } from "express";
import {getProcesses,createProcess,getBrandProcesses,createBrandProcess,} from "../controller/processController.js";
export const processRoutes = Router();
processRoutes.get("/", getProcesses);
processRoutes.post("/", createProcess);
processRoutes.get("/brand-processes", getBrandProcesses);
processRoutes.post("/brand-processes", createBrandProcess);