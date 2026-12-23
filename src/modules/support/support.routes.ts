
import { Router } from "express";
import { createSupportMessage } from "./support.controller.js";

const router = Router();

// Public endpoint: visitors can submit support messages.
router.post("/", createSupportMessage);

export default router;
