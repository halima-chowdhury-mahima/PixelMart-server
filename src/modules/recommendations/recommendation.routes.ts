import { Router } from "express";
import { getAIRecommendations } from "./recommendation.controller.js";

const router = Router();

router.post("/", getAIRecommendations);

export default router;