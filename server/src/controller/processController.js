import { eq } from "drizzle-orm";
import { db } from "../config/db.js";
import { brands, processes } from "../model/brandSchema.ts";
import { brandProcesses } from "../model/brandProcessSchema.ts";

export const getProcesses = async (req, res) => {
    try {
        const result = await db.select().from(processes);
        res.json({ success: true, processes: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const createProcess = async (req, res) => {
    try {
        const { name } = req.body;

        if (!name?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Process name is required.",
            });
        }

        const [process] = await db
            .insert(processes)
            .values({ name: name.trim() })
            .returning();

        res.status(201).json({
            success: true,
            process,
            message: "Process created successfully.",
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "This process already exists.",
            });
        }
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getBrandProcesses = async (req, res) => {
    try {
        const result = await db
            .select({
                id: brandProcesses.id,
                brandId: brandProcesses.brandId,
                processId: brandProcesses.processId,
                minimumStaff: brandProcesses.minimumStaff,
                brandName: brands.name,
                processName: processes.name,
            })
            .from(brandProcesses)
            .innerJoin(brands, eq(brandProcesses.brandId, brands.id))
            .innerJoin(processes, eq(brandProcesses.processId, processes.id));

        res.json({ success: true, brandProcesses: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const createBrandProcess = async (req, res) => {
    try {
        const brandId = Number(req.body.brandId);
        const processId = Number(req.body.processId);
        const minimumStaff = Number(req.body.minimumStaff);

        if (
            !Number.isInteger(brandId) ||
            !Number.isInteger(processId) ||
            !Number.isInteger(minimumStaff) ||
            brandId <= 0 ||
            processId <= 0 ||
            minimumStaff <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Select a brand, process, and valid minimum staff count.",
            });
        }

        const [brand] = await db
            .select()
            .from(brands)
            .where(eq(brands.id, brandId));

        const [process] = await db
            .select()
            .from(processes)
            .where(eq(processes.id, processId));

        if (!brand || !process) {
            return res.status(404).json({
                success: false,
                message: "Brand or process not found.",
            });
        }

        const [created] = await db
            .insert(brandProcesses)
            .values({ brandId, processId, minimumStaff })
            .returning();

        res.status(201).json({
            success: true,
            message: "Brand-process combination created successfully.",
            brandProcess: {
                ...created,
                brandName: brand.name,
                processName: process.name,
            },
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "This brand-process combination already exists.",
            });
        }
        res.status(500).json({ success: false, message: error.message });
    }
};