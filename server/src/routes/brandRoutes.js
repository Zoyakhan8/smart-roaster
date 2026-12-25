import { Router } from "express";
import {
    getBrands,
    createBrand,
    updateBrandStatus,
} from "../controller/brandController";

export const brandRoutes = Router();

brandRoutes.get("/", getBrands);
brandRoutes.post("/", createBrand);
brandRoutes.patch("/:id/status", updateBrandStatus);