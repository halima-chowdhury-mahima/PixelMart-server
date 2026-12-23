
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";

import {
  getSupportMessages,
  getSupportMessageById,
  updateSupportMessageStatus,
} from "./admin.controller.js";

const router = Router();

// All routes in this file require Admin authentication.
router.use(authenticate, authorize("Admin"));

router.get("/support", getSupportMessages);
router.get("/support/:id", getSupportMessageById);
router.patch("/support/:id/status", updateSupportMessageStatus);

export default router;
