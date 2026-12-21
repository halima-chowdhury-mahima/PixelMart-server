
import express from "express";
import cors from "cors";

import { authenticate } from "./middlewares/auth.middleware";
import { authorize } from "./middlewares/role.middleware";

import productRoutes from "./modules/products/product.routes";
import sellerApplicationRoutes from "./modules/sellerApplications/sellerApplication.routes";
import orderRoutes from "./modules/orders/order.routes";
import paymentRoutes from "./modules/payments/payment.routes";
import { stripeWebhook } from "./modules/payments/payment.controller";
import profileRoutes from "./modules/profile/profile.routes";
import recommendationRoutes from "./modules/recommendations/recommendation.routes";
import contactRoutes from "./modules/contact/contact.routes";
import adminRoutes from "./modules/admin/admin.routes";
import supportRoutes from "./modules/support/support.routes";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  })
);

// IMPORTANT: Webhook must receive the raw request body.
// Keep this BEFORE express.json().
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhook
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "PixelMart API is running!",
  });
});

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "PixelMart server is healthy.",
  });
});

app.get("/api/protected/me", authenticate, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Authentication successful!",
    user: req.user,
  });
});

app.get(
  "/api/protected/admin",
  authenticate,
  authorize("Admin"),
  (_req, res) => {
    res.status(200).json({
      success: true,
      message: "Admin access granted!",
    });
  }
);

app.get(
  "/api/protected/seller",
  authenticate,
  authorize("Seller"),
  (_req, res) => {
    res.status(200).json({
      success: true,
      message: "Seller access granted!",
    });
  }
);

app.use("/api/products", productRoutes);
app.use("/api/seller-applications", sellerApplicationRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/contact", supportRoutes);

export default app;
