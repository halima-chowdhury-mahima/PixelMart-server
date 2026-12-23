
import type { Request, Response } from "express";
import mongoose from "mongoose";
import Order from "./order.model.js";

export const getAllAdminOrders = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    const status =
      typeof req.query.status === "string" ? req.query.status : "all";

    const paymentStatus =
      typeof req.query.paymentStatus === "string"
        ? req.query.paymentStatus
        : "all";

    const filter: Record<string, unknown> = {};

    if (status !== "all") {
      if (!["pending", "completed", "cancelled"].includes(status)) {
        res.status(400).json({
          success: false,
          message: "Invalid order status.",
        });
        return;
      }

      filter.status = status;
    }

    if (paymentStatus !== "all") {
      if (!["pending", "paid", "failed", "refunded"].includes(paymentStatus)) {
        res.status(400).json({
          success: false,
          message: "Invalid payment status.",
        });
        return;
      }

      filter.paymentStatus = paymentStatus;
    }

    if (search) {
      const regex = new RegExp(
        search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i"
      );

      filter.$or = [
        { orderNumber: regex },
        { buyerEmail: regex },
        { buyerName: regex },
      ];
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Order.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Admin get orders error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve orders.",
    });
  }
};

export const updateAdminOrderStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = req.params.id;

const { status } = req.body as { status?: string };

if (typeof id !== "string") {
  res.status(400).json({
    success: false,
    message: "Invalid order ID.",
  });
  return;
}
    if (!["pending", "completed", "cancelled"].includes(status || "")) {
      res.status(400).json({
        success: false,
        message: "Invalid order status.",
      });
      return;
    }

    const order = await Order.findById(id);

    if (!order) {
      res.status(404).json({
        success: false,
        message: "Order not found.",
      });
      return;
    }

    if (status === "completed" && order.paymentStatus !== "paid") {
      res.status(400).json({
        success: false,
        message: "Only paid orders can be marked as completed.",
      });
      return;
    }

    if (order.status === "cancelled" && status !== "cancelled") {
      res.status(400).json({
        success: false,
        message: "Cancelled orders cannot be reopened here.",
      });
      return;
    }

    order.status = status as "pending" | "completed" | "cancelled";
    await order.save();

    res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      data: order,
    });
  } catch (error) {
    console.error("Admin update order status error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update order status.",
    });
  }
};
