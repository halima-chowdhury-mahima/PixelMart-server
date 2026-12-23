import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";

import {
  getMyProfile,
  updateMyProfile,
} from "./profile.controller.js";

import {
  uploadProductThumbnailImage,
} from "../products/product.controller.js";

import {
  uploadProductThumbnail,
} from "../products/product.upload.js";

const router = Router();

// Get logged-in user's profile
router.get("/me", authenticate, getMyProfile);

// Update location and bio
router.patch("/me", authenticate, updateMyProfile);

// Upload profile image
router.post(
  "/upload-image",
  authenticate,
  uploadProductThumbnail,
  uploadProductThumbnailImage
);

export default router;