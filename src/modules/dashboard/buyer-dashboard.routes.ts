import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";

import {
  getBuyerDashboardOverview,
} from "./buyer-dashboard.controller.js";

const router = Router();

router.get(
  "/overview",
  authenticate,
  authorize("Buyer"),
  getBuyerDashboardOverview
);

export default router;