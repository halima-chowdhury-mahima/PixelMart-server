import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";

import {
  createVerificationRequest,
  getMyVerification,
  getAllVerifications,
  reviewVerification,
} from "./sellerVerification.controller.js";

const router = Router();

// Seller routes
router.post(
  "/",
  authenticate,
  authorize("Seller"),
  createVerificationRequest
);

router.get(
  "/my",
  authenticate,
  authorize("Seller"),
  getMyVerification
);

// Admin routes
router.get(
  "/",
  authenticate,
  authorize("Admin"),
  getAllVerifications
);

router.patch(
  "/:id/review",
  authenticate,
  authorize("Admin"),
  reviewVerification
);

export default router;