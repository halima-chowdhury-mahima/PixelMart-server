import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";

import {
  getAllUsers,
  updateUserRole,
} from "./user.controller.js";

const router = Router();

router.use(authenticate, authorize("Admin"));

router.get("/", getAllUsers);
router.patch("/:id/role", updateUserRole);

export default router;