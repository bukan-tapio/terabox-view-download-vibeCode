import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { fileRouter } from "./routes/files.js";
import { shareRouter } from "./routes/share.js";
import { quotaRouter } from "./routes/quota.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { teraboxClient } from "./services/terabox.js";

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDist = path.resolve(__dirname, "../../client/dist");
const clientIndex = path.join(clientDist, "index.html");

// Middleware
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json());

async function ensureTeraBoxReady(req, res, next) {
  try {
    await teraboxClient.ensureReady();
    next();
  } catch (err) {
    next(err);
  }
}

// API routes. TeraBox initialization is only needed for API calls, not for
// loading the React app or React Router fallback pages.
app.use("/api/files", ensureTeraBoxReady, fileRouter);
app.use("/api/share", ensureTeraBoxReady, shareRouter);
app.use("/api/quota", ensureTeraBoxReady, quotaRouter);

// Production frontend + React Router history fallback.
if (fs.existsSync(clientIndex)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(clientIndex);
  });
}

// Global error handler
app.use(errorHandler);

export default app;
