
import type { Request, Response } from "express";
import mongoose from "mongoose";
import SellerApplication from "./sellerApplication.model.js";

// Buyer submits a seller application
export const createApplication = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { fullName, storeName, category, portfolioUrl, message } = req.body;
    const userId = req.user!.id;

    if (!fullName || !storeName || !category || !message) {
      res.status(400).json({
        success: false,
        message: "Please provide all required application fields.",
      });
      return;
    }

    const existingApplication = await SellerApplication.findOne({
      userId,
      status: { $in: ["pending", "approved"] },
    });

    if (existingApplication) {
      res.status(409).json({
        success: false,
        message: "You already have a pending or approved application.",
        data: existingApplication,
      });
      return;
    }

    const application = await SellerApplication.create({
      userId,
      fullName,
      storeName,
      category,
      portfolioUrl,
      message,
      status: "pending",
    });

    res.status(201).json({
      success: true,
      message: "Seller application submitted successfully.",
      data: application,
    });
  } catch (error) {
    console.error("Create seller application error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to submit seller application.",
    });
  }
};

// Buyer checks their own application
export const getMyApplication = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const application = await SellerApplication.findOne({
      userId: req.user!.id,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    console.error("Get my application error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve your application.",
    });
  }
};

// Admin views all seller applications
export const getAllApplications = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};

    if (
      req.query.status === "pending" ||
      req.query.status === "approved" ||
      req.query.status === "rejected"
    ) {
      filter.status = req.query.status;
    }

    const [applications, total] = await Promise.all([
      SellerApplication.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      SellerApplication.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: applications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get all applications error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve seller applications.",
    });
  }
};

// Admin approves or rejects an application

export const reviewApplication = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = req.params.id;
    const requestedStatus = req.body.status;

    if (
      typeof id !== "string" ||
      !mongoose.Types.ObjectId.isValid(id)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid application ID.",
      });
      return;
    }

    if (
      requestedStatus !== "approved" &&
      requestedStatus !== "rejected"
    ) {
      res.status(400).json({
        success: false,
        message: "Status must be approved or rejected.",
      });
      return;
    }

    const application = await SellerApplication.findOne({
      _id: id,
      status: "pending",
    });

    if (!application) {
      res.status(404).json({
        success: false,
        message: "Pending seller application not found.",
      });
      return;
    }

    if (requestedStatus === "approved") {
      const db = mongoose.connection.db;

      if (!db) {
        res.status(500).json({
          success: false,
          message: "Database connection is unavailable.",
        });
        return;
      }

      const userId = application.userId;

      const userFilter = mongoose.Types.ObjectId.isValid(userId)
        ? {
            $or: [
              { _id: new mongoose.Types.ObjectId(userId) },
              { _id: userId },
            ],
          }
        : { _id: userId };

      const userResult = await db.collection("user").updateOne(
        userFilter,
        { $set: { role: "Seller" } }
      );

      if (userResult.matchedCount === 0) {
        res.status(404).json({
          success: false,
          message: "The applicant's user account was not found.",
        });
        return;
      }
    }

    application.status = requestedStatus;
    application.reviewedBy = req.user!.id;
    application.reviewedAt = new Date();

    await application.save();

    res.status(200).json({
      success: true,
      message:
        requestedStatus === "approved"
          ? "Application approved. User role updated to Seller."
          : "Seller application rejected.",
      data: application,
    });
  } catch (error) {
    console.error("Review seller application error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to review seller application.",
    });
  }
};

