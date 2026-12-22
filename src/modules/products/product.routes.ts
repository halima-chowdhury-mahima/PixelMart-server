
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

import {
  createDigitalUploadUrl,
  confirmDigitalUpload,
} from "./product.storage.controller";

import { downloadPurchasedProduct } from "./product.download.controller";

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

// Seller private digital file upload
router.post(
  "/upload-digital-file",
  authenticate,
  authorize("Seller"),
  createDigitalUploadUrl
);

router.post(
  "/confirm-digital-upload",
  authenticate,
  authorize("Seller"),
  confirmDigitalUpload
);

// Buyer secure download
router.get(
  "/:id/download",
  authenticate,
  authorize("Buyer"),
  downloadPurchasedProduct
);

// Seller thumbnail upload
router.post(
  "/upload-thumbnail",
  authenticate,
  authorize("Seller"),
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
