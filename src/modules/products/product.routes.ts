
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/role.middleware";

import {
  getProducts,
  getProductById,
  createProduct,
  getMyProducts,
  updateMyProduct,
  deleteMyProduct,
  moderateProduct,
  uploadProductThumbnailImage,
} from "./product.controller";

import { uploadProductThumbnail } from "./product.upload";

const router = Router();

// Public routes
router.get("/", getProducts);

// Seller routes
router.get(
  "/seller/mine",
  authenticate,
  authorize("Seller"),
  getMyProducts
);

// Seller image upload
router.post(
  "/upload-thumbnail",
  authenticate,
  uploadProductThumbnail,
  uploadProductThumbnailImage
);

// Admin moderation
router.patch(
  "/admin/:id/moderate",
  authenticate,
  authorize("Admin"),
  moderateProduct
);

// Seller product management
router.post("/", authenticate, authorize("Seller"), createProduct);

router.patch(
  "/:id",
  authenticate,
  authorize("Seller"),
  updateMyProduct
);

router.delete(
  "/:id",
  authenticate,
  authorize("Seller"),
  deleteMyProduct
);

// Dynamic route - keep last
router.get("/:id", getProductById);

export default router;
