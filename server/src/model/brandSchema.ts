import { boolean, pgTable, serial, text } from "drizzle-orm/pg-core";

export const brands=pgTable("brands",{
    id:serial("brand_id").primaryKey().notNull(),
    name:text("name").notNull().unique(),
    isActive:boolean("is_active").notNull().default(true)
})

export const processes=pgTable("processes",{
    id:serial("process_id").primaryKey().notNull(),
    name:text("name").notNull().unique()
})