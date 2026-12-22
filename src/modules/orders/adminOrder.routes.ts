
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/role.middleware";

import {
  getAllAdminOrders,
  updateAdminOrderStatus,
} from "./adminOrder.controller";

const router = Router();

router.use(authenticate, authorize("Admin"));

router.get("/", getAllAdminOrders);
router.patch("/:id/status", updateAdminOrderStatus);

export default router;
