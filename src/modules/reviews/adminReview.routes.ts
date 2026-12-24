
import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";

import {
  getAdminReviews,
  deleteAdminReview,
} from "./adminReview.controller.js";

const router = Router();

// Admin-only access
router.use(authenticate, authorize("Admin"));

// Get all reviews
router.get("/", getAdminReviews);

// Delete review
router.delete("/:id", deleteAdminReview);

export default router;
