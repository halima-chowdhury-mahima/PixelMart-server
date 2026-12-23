import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";

import {
  getMyProfile,
  updateMyProfile,
} from "./profile.controller";

import {
  uploadProductThumbnailImage,
} from "../products/product.controller";

import {
  uploadProductThumbnail,
} from "../products/product.upload";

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