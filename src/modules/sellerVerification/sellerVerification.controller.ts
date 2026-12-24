
import type { Request, Response } from "express";
import mongoose from "mongoose";
import type { Collection, Filter } from "mongodb";
import SellerVerification from "./sellerVerification.model.js";

const DOCUMENT_TYPES = [
  "national_id",
  "passport",
  "business_license",
  "other",
] as const;

type VerificationStatus = "pending" | "approved" | "rejected";

type BetterAuthUser = {
  _id: mongoose.Types.ObjectId | string;
  [key: string]: unknown;
};
// Build a filter that supports both ObjectId and string user IDs.
const getUserFilter = (
  userId: string
): Filter<BetterAuthUser> => {
  if (mongoose.Types.ObjectId.isValid(userId)) {
    return {
      $or: [
        { _id: new mongoose.Types.ObjectId(userId) },
        { _id: userId },
      ],
    };
  }

  return { _id: userId };
};

// Update Better Auth user collection
const updateUserVerification = async (
  userId: string,
  status: VerificationStatus
): Promise<boolean> => {
  const db = mongoose.connection.db;

  if (!db) {
    throw new Error("Database connection is unavailable.");
  }

  const userCollection = db.collection(
    "user"
  ) as unknown as Collection<BetterAuthUser>;

  const result = await userCollection.updateOne(
    getUserFilter(userId),
    {
      $set: {
        isVerified: status === "approved",
        verificationStatus: status,
      },
    }
  );

  return result.matchedCount > 0;
};

// Seller submits verification request
export const createVerificationRequest = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user!.id;

    const {
      fullName,
      storeName,
      documentType,
      documentUrl,
      additionalInfo,
    } = req.body;

    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      typeof storeName !== "string" ||
      !storeName.trim() ||
      typeof documentType !== "string" ||
      !DOCUMENT_TYPES.includes(
        documentType as (typeof DOCUMENT_TYPES)[number]
      ) ||
      typeof documentUrl !== "string" ||
      !documentUrl.trim()
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide all required verification information.",
      });
      return;
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(documentUrl);
    } catch {
      res.status(400).json({
        success: false,
        message: "Please provide a valid document URL.",
      });
      return;
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      res.status(400).json({
        success: false,
        message: "Document URL must use HTTP or HTTPS.",
      });
      return;
    }

    if (
      additionalInfo !== undefined &&
      (typeof additionalInfo !== "string" ||
        additionalInfo.length > 1000)
    ) {
      res.status(400).json({
        success: false,
        message: "Additional information must be within 1000 characters.",
      });
      return;
    }

    const existingRequest = await SellerVerification.findOne({
      userId,
      status: { $in: ["pending", "approved"] },
    });

    if (existingRequest) {
      res.status(409).json({
        success: false,
        message:
          "You already have a pending or approved verification request.",
        data: existingRequest,
      });
      return;
    }

    const verification = await SellerVerification.create({
      userId,
      fullName: fullName.trim(),
      storeName: storeName.trim(),
      documentType,
      documentUrl: parsedUrl.toString(),
      additionalInfo:
        typeof additionalInfo === "string"
          ? additionalInfo.trim()
          : undefined,
      status: "pending",
    });

    const userUpdated = await updateUserVerification(
      userId,
      "pending"
    );

    if (!userUpdated) {
      await SellerVerification.deleteOne({
        _id: verification._id,
      });

      res.status(404).json({
        success: false,
        message: "The seller's user account was not found.",
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: "Verification request submitted successfully.",
      data: verification,
    });
  } catch (error) {
    console.error("Create verification request error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to submit verification request.",
    });
  }
};

// Seller checks their own verification request
export const getMyVerification = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const verification = await SellerVerification.findOne({
      userId: req.user!.id,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: verification,
    });
  } catch (error) {
    console.error("Get my verification error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve verification information.",
    });
  }
};

// Admin views all verification requests
export const getAllVerifications = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const skip = (page - 1) * limit;
    const filter: Record<string, unknown> = {};

    if (
      req.query.status === "pending" ||
      req.query.status === "approved" ||
      req.query.status === "rejected"
    ) {
      filter.status = req.query.status;
    }

    const [verifications, total] = await Promise.all([
      SellerVerification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      SellerVerification.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: verifications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get all verifications error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve verification requests.",
    });
  }
};

// Admin approves or rejects a verification request
export const reviewVerification = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = req.params.id;
    const requestedStatus = req.body.status;
    const rejectionReason = req.body.rejectionReason;

    if (
      typeof id !== "string" ||
      !mongoose.Types.ObjectId.isValid(id)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid verification ID.",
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

    if (
      requestedStatus === "rejected" &&
      rejectionReason !== undefined &&
      (typeof rejectionReason !== "string" ||
        rejectionReason.length > 500)
    ) {
      res.status(400).json({
        success: false,
        message: "Rejection reason must be within 500 characters.",
      });
      return;
    }

    const verification = await SellerVerification.findOne({
      _id: id,
      status: "pending",
    });

    if (!verification) {
      res.status(404).json({
        success: false,
        message: "Pending verification request not found.",
      });
      return;
    }

    const userUpdated = await updateUserVerification(
      verification.userId,
      requestedStatus
    );

    if (!userUpdated) {
      res.status(404).json({
        success: false,
        message: "The seller's user account was not found.",
      });
      return;
    }

    verification.status = requestedStatus;
    verification.reviewedBy = req.user!.id;
    verification.reviewedAt = new Date();

    if (requestedStatus === "rejected") {
      verification.rejectionReason =
        typeof rejectionReason === "string"
          ? rejectionReason.trim()
          : undefined;
    } else {
      verification.rejectionReason = undefined;
    }

    await verification.save();

    res.status(200).json({
      success: true,
      message:
        requestedStatus === "approved"
          ? "Seller verification approved successfully."
          : "Seller verification rejected.",
      data: verification,
    });
  } catch (error) {
    console.error("Review verification error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to review verification request.",
    });
  }
};
