
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";

import {
  getProducts,
  getProductById,
  createProduct,
  getMyProducts,
  updateMyProduct,
  deleteMyProduct,
  moderateProduct,
  uploadProductThumbnailImage,
  getAdminProducts,
} from "./product.controller.js";

import { uploadProductThumbnail } from "./product.upload.js";

import {
  createDigitalUploadUrl,
  confirmDigitalUpload,
} from "./product.storage.controller.js";

import { downloadPurchasedProduct } from "./product.download.controller.js";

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

// Admin product management
router.get(
  "/admin",
  authenticate,
  authorize("Admin"),
  getAdminProducts
);

// Admin approve/reject product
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
