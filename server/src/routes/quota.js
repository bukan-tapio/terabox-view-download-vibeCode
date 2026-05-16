import { Router } from "express";
import { teraboxClient } from "../services/terabox.js";

export const quotaRouter = Router();

/** GET /api/quota */
quotaRouter.get("/", async (req, res, next) => {
  try {
    const quota = await teraboxClient.client.getQuota();
    res.json(quota);
  } catch (err) {
    next(err);
  }
});
