
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";

import {
  getMyWishlist,
  addToWishlist,
  removeFromWishlist,
} from "./wishlist.controller.js";

const router = Router();

router.use(authenticate, authorize("Buyer"));

router.get("/", getMyWishlist);
router.post("/:productId", addToWishlist);
router.delete("/:productId", removeFromWishlist);

export default router;
