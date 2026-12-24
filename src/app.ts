
import express from "express";
import cors from "cors";


import { authenticate } from "./middlewares/auth.middleware.js";
import { authorize } from "./middlewares/role.middleware.js";

import productRoutes from "./modules/products/product.routes.js";
import sellerApplicationRoutes from "./modules/sellerApplications/sellerApplication.routes.js";
import orderRoutes from "./modules/orders/order.routes.js";
import paymentRoutes from "./modules/payments/payment.routes.js";
import { stripeWebhook } from "./modules/payments/payment.controller.js";
import profileRoutes from "./modules/profile/profile.routes.js";
import recommendationRoutes from "./modules/recommendations/recommendation.routes.js";
import contactRoutes from "./modules/contact/contact.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";
import supportRoutes from "./modules/support/support.routes.js";
import userRoutes from "./modules/users/user.routes.js";
import adminOrderRoutes from "./modules/orders/adminOrder.routes.js";
import adminPaymentRoutes from "./modules/payments/adminPayment.routes.js";
import reviewRoutes from "./modules/reviews/review.routes.js";
import adminReviewRoutes from "./modules/reviews/adminReview.routes.js";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./config/auth.js";
import wishlistRoutes from "./modules/users/wishlist.routes.js";
import notificationRoutes from "./modules/users/notification.routes.js";
import sellerVerificationRoutes from "./modules/sellerVerification/sellerVerification.routes.js";
import buyerDashboardRoutes from "./modules/dashboard/buyer-dashboard.routes.js";



const app = express();

// Allowed frontend origins
const allowedOrigins = [
  process.env.CLIENT_URL,
  "https://pixel-mart-client-gj3c.vercel.app",
  "http://localhost:3000",
]
  .filter(Boolean)
  .flatMap((origin) => origin!.split(","))
  .map((origin) => origin.trim().replace(/\/+$/, ""));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin.replace(/\/+$/, "");

      // Exact allowed origins
      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      // Allow only PixelMart frontend Vercel preview deployments
      const isPixelMartPreview =
        /^https:\/\/pixel-mart-client-gj3c-[a-z0-9-]+\.vercel\.app$/i.test(
          normalizedOrigin
        );

      if (isPixelMartPreview) {
        return callback(null, true);
      }

      console.error(`CORS blocked origin: ${origin}`);

      return callback(new Error(`CORS blocked origin: ${origin}`));
    },

    credentials: true,
  })
);



// Better Auth routes
app.all("/api/auth/*splat", toNodeHandler(auth));

// Stripe webhook must receive the raw request body.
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
app.use("/api/admin/users", userRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/admin/payments", adminPaymentRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/admin/reviews", adminReviewRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/seller-verification", sellerVerificationRoutes);
app.use("/api/buyer-dashboard", buyerDashboardRoutes);


export default app;