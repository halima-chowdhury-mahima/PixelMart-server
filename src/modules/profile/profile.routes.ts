
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import {
  uploadProductThumbnailImage,
} from "../products/product.controller";
import {
  uploadProductThumbnail,
} from "../products/product.upload";

const router = Router();

router.post(
  "/upload-image",
  authenticate,
  uploadProductThumbnail,
  uploadProductThumbnailImage
);

export default router;
