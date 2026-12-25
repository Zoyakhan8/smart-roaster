import { Router } from "express";
import { getEmployees } from "../controller/employeeController.js";
export const employeeRoutes = Router();
employeeRoutes.get("/", getEmployees);