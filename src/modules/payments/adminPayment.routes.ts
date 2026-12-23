import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/role.middleware.js";
import { getAllAdminPayments } from "./adminPayment.controller.js";

const router = Router();

router.use(authenticate, authorize("Admin"));

router.get("/", getAllAdminPayments);

export default router;