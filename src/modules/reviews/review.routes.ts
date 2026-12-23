
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";
import {
  createReview,
  getProductReviews,
} from "./review.controller.js";

const router = Router();

router.get("/product/:productId", getProductReviews);

router.post(
  "/",
  authenticate,
  authorize("Buyer"),
  createReview
);

export default router;
