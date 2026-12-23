
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";

import {
  getAllAdminOrders,
  updateAdminOrderStatus,
} from "./adminOrder.controller.js";

const router = Router();

router.use(authenticate, authorize("Admin"));

router.get("/", getAllAdminOrders);
router.patch("/:id/status", updateAdminOrderStatus);

export default router;
