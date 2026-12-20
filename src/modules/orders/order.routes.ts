
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/role.middleware";
import {
  createOrder,
  getMyOrders,
  getMyOrderById,
  getSellerOrders,
} from "./order.controller";

const router = Router();

// Seller routes — keep before /:id
router.get(
  "/seller/mine",
  authenticate,
  authorize("Seller"),
  getSellerOrders
);

// Buyer routes
router.post("/", authenticate, authorize("Buyer"), createOrder);

router.get("/", authenticate, authorize("Buyer"), getMyOrders);

router.get("/:id", authenticate, authorize("Buyer"), getMyOrderById);

export default router;
