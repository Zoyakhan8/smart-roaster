import { Router } from "express";
import {
    getBrands,
    createBrand,
    updateBrandStatus,
} from "../controller/brandController.js";

export const brandRoutes = Router();

brandRoutes.get("/", getBrands);
brandRoutes.post("/", createBrand);
brandRoutes.patch("/:id/status", updateBrandStatus);