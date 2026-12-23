import type { Request, Response } from "express";
import mongoose from "mongoose";
import Payment from "./payment.model.js";

const validStatuses = ["pending", "paid", "failed", "cancelled"];

export const getAllAdminPayments = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    const status =
      typeof req.query.status === "string" ? req.query.status : "all";

    if (status !== "all" && !validStatuses.includes(status)) {
      res.status(400).json({
        success: false,
        message: "Invalid payment status.",
      });
      return;
    }

    const filter: Record<string, unknown> = {};

    if (status !== "all") {
      filter.status = status;
    }

    if (search) {
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&",
      );

      const regex = new RegExp(escapedSearch, "i");

      filter.$or = [
        { orderId: regex },
        { buyerId: regex },
        { stripeSessionId: regex },
        { stripePaymentIntentId: regex },
      ];
    }

    const [payments, total, statusCounts] = await Promise.all([
      Payment.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Payment.countDocuments(filter),

      Payment.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            amount: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    // Buyer information comes from Better Auth's user collection.
    const database = mongoose.connection.db;

    if (!database) {
      throw new Error("Database connection is not available.");
    }

    const buyerIds = [...new Set(payments.map((payment) => payment.buyerId))];

    const objectIds = buyerIds
  .filter((id) => mongoose.Types.ObjectId.isValid(id))
  .map((id) => new mongoose.Types.ObjectId(id));

    const users =
  buyerIds.length > 0
    ? await database
        .collection("user")
        .find({
          $or: [
            { _id: { $in: objectIds } },
            { id: { $in: buyerIds } },
          ],
        })
        .toArray()
    : [];

    const userMap = new Map<
      string,
      { name: string; email: string }
    >();

    for (const user of users) {
      const buyer = {
        name: typeof user.name === "string" ? user.name : "Unknown Buyer",
        email: typeof user.email === "string" ? user.email : "N/A",
      };

      if (user._id) {
        userMap.set(String(user._id), buyer);
      }

      if (typeof user.id === "string") {
        userMap.set(user.id, buyer);
      }
    }

    const enrichedPayments = payments.map((payment) => ({
      ...payment,
      buyer: userMap.get(payment.buyerId) || {
        name: "Unknown Buyer",
        email: "N/A",
      },
    }));

    const stats = {
      total: await Payment.countDocuments(),
      pending: 0,
      paid: 0,
      failed: 0,
      cancelled: 0,
      totalPaidAmount: 0,
    };

    for (const item of statusCounts) {
      const key = item._id as keyof typeof stats;

      if (
        key === "pending" ||
        key === "paid" ||
        key === "failed" ||
        key === "cancelled"
      ) {
        stats[key] = item.count;
      }

      if (item._id === "paid") {
        stats.totalPaidAmount = item.amount;
      }
    }

    res.status(200).json({
      success: true,
      data: enrichedPayments,
      stats,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get Admin Payments Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve payments.",
    });
  }
};