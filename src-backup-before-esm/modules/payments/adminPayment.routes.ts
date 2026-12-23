import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/role.middleware";
import { getAllAdminPayments } from "./adminPayment.controller";

const router = Router();

router.use(authenticate, authorize("Admin"));

router.get("/", getAllAdminPayments);

export default router;