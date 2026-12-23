
import type { Request, Response } from "express";
import mongoose from "mongoose";
import Order from "./order.model.js";
import Product from "../products/product.model.js";

// Create a new order
export const createOrder = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const buyerId = req.user!.id;
    const { items, paymentMethod } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({
        success: false,
        message: "At least one product is required.",
      });
      return;
    }

    if (paymentMethod !== "stripe" && paymentMethod !== "sslcommerz") {
      res.status(400).json({
        success: false,
        message: "Invalid payment method.",
      });
      return;
    }

    const productQuantities = new Map<string, number>();

    for (const item of items) {
      if (
        !item ||
        typeof item.productId !== "string" ||
        !mongoose.Types.ObjectId.isValid(item.productId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 10
      ) {
        res.status(400).json({
          success: false,
          message: "Invalid product ID or quantity.",
        });
        return;
      }

      const currentQuantity =
        productQuantities.get(item.productId) || 0;

      productQuantities.set(
        item.productId,
        currentQuantity + item.quantity
      );
    }

    const productIds = Array.from(productQuantities.keys());

    const products = await Product.find({
      _id: { $in: productIds },
      status: "approved",
    }).select("-fileUrl");

    if (products.length !== productIds.length) {
      res.status(404).json({
        success: false,
        message: "One or more products are unavailable.",
      });
      return;
    }

    const orderItems = products.map((product) => ({
      productId: product._id.toString(),
      title: product.title,
      sellerId: product.sellerId,
      price: product.price,
      quantity: productQuantities.get(product._id.toString())!,
    }));

    if (orderItems.some((item) => item.sellerId === buyerId)) {
      res.status(400).json({
        success: false,
        message: "You cannot purchase your own product.",
      });
      return;
    }

    const subtotal = orderItems.reduce(
      (total, item) => total + item.price * item.quantity,
      0
    );

    const platformFee = Number((subtotal * 0.1).toFixed(2));
    const sellerEarnings = Number((subtotal * 0.9).toFixed(2));

    const order = await Order.create({
      buyerId,
      items: orderItems,
      subtotal,
      discount: 0,
      platformFee,
      sellerEarnings,
      total: subtotal,
      paymentMethod,
      paymentStatus: "pending",
      status: "pending",
    });

    res.status(201).json({
      success: true,
      message: "Order created. Complete payment to confirm your purchase.",
      data: order,
    });
  } catch (error) {
    console.error("Create order error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create order.",
    });
  }
};

// Get buyer's own orders
export const getMyOrders = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const buyerId = req.user!.id;

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const [orders, total] = await Promise.all([
      Order.find({ buyerId })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Order.countDocuments({ buyerId }),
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
    console.error("Get buyer orders error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve orders.",
    });
  }
};

// Get one buyer-owned order
export const getMyOrderById = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = req.params.id;

    if (
      typeof id !== "string" ||
      !mongoose.Types.ObjectId.isValid(id)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
      return;
    }

    const order = await Order.findOne({
      _id: id,
      buyerId: req.user!.id,
    });

    if (!order) {
      res.status(404).json({
        success: false,
        message: "Order not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    console.error("Get order details error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve order details.",
    });
  }
};



export const getSellerOrders = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const sellerId = req.user!.id;

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const [orders, total] = await Promise.all([
      Order.find({
        "items.sellerId": sellerId,
      })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Order.countDocuments({
        "items.sellerId": sellerId,
      }),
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
    console.error("Get seller orders error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve seller orders.",
    });
  }
};
