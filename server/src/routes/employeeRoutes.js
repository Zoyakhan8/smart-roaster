import { Router } from "express";
import { getEmployees } from "../controller/employeeController";
export const employeeRoutes = Router();
employeeRoutes.get("/", getEmployees);