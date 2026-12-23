
import { Router } from "express";

import {
  createContactMessage,
  getAdminContactMessages,
  getAdminContactMessageById,
  updateContactMessageStatus,
  updateContactMessageNote,
} from "./contact.controller";

import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/role.middleware";

const router = Router();

// Public contact form
router.post("/", createContactMessage);

// Admin-only support management
router.get(
  "/admin",
  authenticate,
  authorize("Admin"),
  getAdminContactMessages
);

router.get(
  "/admin/:id",
  authenticate,
  authorize("Admin"),
  getAdminContactMessageById
);

router.patch(
  "/admin/:id/status",
  authenticate,
  authorize("Admin"),
  updateContactMessageStatus
);

router.patch(
  "/admin/:id/note",
  authenticate,
  authorize("Admin"),
  updateContactMessageNote
);

export default router;
