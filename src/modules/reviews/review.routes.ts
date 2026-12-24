
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";

import {
  createReview,
  getProductReviews,
  getMyReviews,
  updateMyReview,
  deleteMyReview,
} from "./review.controller.js";

const router = Router();

// Public product reviews
router.get("/product/:productId", getProductReviews);

// Buyer-only review management
router.get(
  "/my",
  authenticate,
  authorize("Buyer"),
  getMyReviews
);

router.post(
  "/",
  authenticate,
  authorize("Buyer"),
  createReview
);

router.patch(
  "/:id",
  authenticate,
  authorize("Buyer"),
  updateMyReview
);

router.delete(
  "/:id",
  authenticate,
  authorize("Buyer"),
  deleteMyReview
);

export default router;
