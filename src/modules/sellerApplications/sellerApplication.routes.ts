
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";
import {
  createApplication,
  getMyApplication,
  getAllApplications,
  reviewApplication,
} from "./sellerApplication.controller.js";

const router = Router();

// Buyer routes
router.post(
  "/",
  authenticate,
  authorize("Buyer"),
  createApplication
);

router.get(
  "/my",
  authenticate,
  authorize("Buyer", "Seller"),
  getMyApplication
);

// Admin routes
router.get(
  "/",
  authenticate,
  authorize("Admin"),
  getAllApplications
);

router.patch(
  "/:id/review",
  authenticate,
  authorize("Admin"),
  reviewApplication
);

export default router;
