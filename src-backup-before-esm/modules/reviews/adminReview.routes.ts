
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/role.middleware";
import {
  getAdminReviews,
  deleteAdminReview,
} from "./adminReview.controller";

const router = Router();

router.use(authenticate, authorize("Admin"));

router.get("/", getAdminReviews);
router.delete("/:id", deleteAdminReview);

export default router;
