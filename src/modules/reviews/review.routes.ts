
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/role.middleware";
import {
  createReview,
  getProductReviews,
} from "./review.controller";

const router = Router();

router.get("/product/:productId", getProductReviews);

router.post(
  "/",
  authenticate,
  authorize("Buyer"),
  createReview
);

export default router;
