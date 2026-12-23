
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";
import {
  createCheckoutSession,
  getPaymentStatus,
} from "./payment.controller.js";

const router = Router();

router.post(
  "/create-checkout-session",
  authenticate,
  authorize("Buyer"),
  createCheckoutSession
);

router.get(
  "/:orderId",
  authenticate,
  authorize("Buyer"),
  getPaymentStatus
);

export default router;
