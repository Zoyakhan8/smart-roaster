import { eq, desc } from "drizzle-orm";
import { db } from "../config/db.js";
import { brands } from "../model/brandSchema.ts";

export const getBrands = async (req, res) => {
    try {
        const result = await db.select().from(brands);

        res.json({ success: true, brands: result });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

export const createBrand = async (req, res) => {
    try {
        const { name } = req.body;

        if (!name?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Brand name is required.",
            });
        }

        const [brand] = await db
            .insert(brands)
            .values({ name: name.trim() })
            .returning();

        res.status(201).json({
            success: true,
            message: "Brand created successfully.",
            brand,
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "A brand with this name already exists.",
            });
        }

        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

export const updateBrandStatus = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { isActive } = req.body;

        if (!Number.isInteger(id) || typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Valid brand ID and status are required.",
            });
        }

        const [brand] = await db
            .update(brands)
            .set({ isActive })
            .where(eq(brands.id, id))
            .returning();

        if (!brand) {
            return res.status(404).json({
                success: false,
                message: "Brand not found.",
            });
        }

        res.json({ success: true, brand });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};