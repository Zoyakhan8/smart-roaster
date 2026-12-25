import express from "express";
import cors from "cors";
import { PORT } from "./config/env.js";
import path from "path";
import { fileURLToPath } from "url";
import indexRoutes from "./routes/indexRoutes.js";
const server=express();
server.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://smart-roaster-five.vercel.app"
    ],
    credentials: true,
  })
);

server.use(express.json())
server.use(express.urlencoded({ extended: true }));
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
server.use(express.static(path.join(__dirname,"public")))
server.use("/api", indexRoutes);
server.listen(Number(PORT), "0.0.0.0", () => {
  console.log(`Roaster server running on port ${PORT}`);
});