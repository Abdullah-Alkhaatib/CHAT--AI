import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import { createCodingPlan, recordCodingPlan } from "../controllers/coding-agent.controller";
import upload from "../middleware/upload.middleware";

const router = Router();
router.post("/plan", authMiddleware, upload.single("image"), createCodingPlan);
router.post("/record", authMiddleware, upload.single("image"), recordCodingPlan);
export default router;
