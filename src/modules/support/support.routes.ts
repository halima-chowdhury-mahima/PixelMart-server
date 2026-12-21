
import { Router } from "express";
import { createSupportMessage } from "./support.controller";

const router = Router();

// Public endpoint: visitors can submit support messages.
router.post("/", createSupportMessage);

export default router;
