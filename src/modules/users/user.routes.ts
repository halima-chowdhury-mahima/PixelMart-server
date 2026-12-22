import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/role.middleware";

import {
  getAllUsers,
  updateUserRole,
} from "./user.controller";

const router = Router();

router.use(authenticate, authorize("Admin"));

router.get("/", getAllUsers);
router.patch("/:id/role", updateUserRole);

export default router;