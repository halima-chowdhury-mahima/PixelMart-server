
import type { Request, Response } from "express";
import mongoose from "mongoose";
import SupportMessage, {
  type SupportStatus,
} from "../support/support.model.js";

const validStatuses: SupportStatus[] = [
  "new",
  "in_progress",
  "resolved",
];

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/admin/support
export const getSupportMessages = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    const status =
      typeof req.query.status === "string"
        ? req.query.status
        : "";

    const pageValue = Number(req.query.page) || 1;
    const limitValue = Number(req.query.limit) || 10;

    const page = Math.max(1, Math.floor(pageValue));
    const limit = Math.min(50, Math.max(1, Math.floor(limitValue)));

    if (status && !validStatuses.includes(status as SupportStatus)) {
      res.status(400).json({
        success: false,
        message: "Invalid support status.",
      });
      return;
    }

    const filter: Record<string, unknown> = {};

    if (status) {
      filter.status = status;
    }

    if (search) {
      const safeSearch = new RegExp(escapeRegex(search), "i");

      filter.$or = [
        { name: safeSearch },
        { email: safeSearch },
        { subject: safeSearch },
        { message: safeSearch },
      ];
    }

    const [messages, total, newCount, inProgressCount, resolvedCount] =
      await Promise.all([
        SupportMessage.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .select("-__v")
          .lean(),

        SupportMessage.countDocuments(filter),
        SupportMessage.countDocuments({ status: "new" }),
        SupportMessage.countDocuments({ status: "in_progress" }),
        SupportMessage.countDocuments({ status: "resolved" }),
      ]);

    res.status(200).json({
      success: true,
      data: messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats: {
        total: newCount + inProgressCount + resolvedCount,
        new: newCount,
        inProgress: inProgressCount,
        resolved: resolvedCount,
      },
    });
  } catch (error) {
    console.error("Get support messages error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve support messages.",
    });
  }
};

// GET /api/admin/support/:id
export const getSupportMessageById = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid support message ID.",
      });
      return;
    }

    const supportMessage = await SupportMessage.findById(id).select("-__v");

    if (!supportMessage) {
      res.status(404).json({
        success: false,
        message: "Support message not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: supportMessage,
    });
  } catch (error) {
    console.error("Get support message details error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve support message.",
    });
  }
};

// PATCH /api/admin/support/:id/status
export const updateSupportMessageStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body as { status?: string };

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid support message ID.",
      });
      return;
    }

    if (
      typeof status !== "string" ||
      !validStatuses.includes(status as SupportStatus)
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid support status.",
      });
      return;
    }

    const supportMessage = await SupportMessage.findByIdAndUpdate(
      id,
      { $set: { status } },
      {
        new: true,
        runValidators: true,
      }
    ).select("-__v");

    if (!supportMessage) {
      res.status(404).json({
        success: false,
        message: "Support message not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Support message status updated successfully.",
      data: supportMessage,
    });
  } catch (error) {
    console.error("Update support message status error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update support message status.",
    });
  }
};
