
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";
import {
  getAdminReviews,
  deleteAdminReview,
} from "./adminReview.controller.js";

const router = Router();

router.use(authenticate, authorize("Admin"));

router.get("/", getAdminReviews);
router.delete("/:id", deleteAdminReview);

export default router;
