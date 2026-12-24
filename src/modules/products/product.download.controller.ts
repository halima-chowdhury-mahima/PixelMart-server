import type { Request, Response } from "express";
import mongoose from "mongoose";

import Product from "./product.model.js";
import Order from "../orders/order.model.js";
import Payment from "../payments/payment.model.js";
import DownloadHistory from "../downloads/download-history.model.js";

import { createPrivateDownload } from "./product.storage.js";

export const downloadPurchasedProduct = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const buyerId = req.user!.id;
    const productId = req.params.id;

    if (
      typeof productId !== "string" ||
      !mongoose.Types.ObjectId.isValid(productId)
    ) {
      res.status(400).json({
        message: "Invalid product ID.",
      });
      return;
    }

    // Product must exist and be approved.
    const product = await Product.findOne({
      _id: productId,
      status: "approved",
    }).select("+storageKey");

    if (!product || !product.storageKey) {
      res.status(404).json({
        message: "Product file not found.",
      });
      return;
    }

    // Find a completed, paid order containing this product.
    const order = await Order.findOne({
      buyerId,
      paymentStatus: "paid",
      status: "completed",
      "items.productId": productId,
    });

    if (!order) {
      res.status(403).json({
        message: "You must purchase this product before downloading.",
      });
      return;
    }

    // Confirm payment record on the server as well.
    const payment = await Payment.findOne({
      orderId: order._id.toString(),
      buyerId,
      status: "paid",
    });

    if (!payment) {
      res.status(403).json({
        message: "A verified successful payment is required.",
      });
      return;
    }

    // Generate private download link.
    const downloadUrl = await createPrivateDownload(
      product.storageKey
    );

    // Save access history without breaking a valid download
    // if history tracking temporarily fails.
    try {
      await DownloadHistory.create({
        buyerId,
        productId,
        accessedAt: new Date(),
      });
    } catch (historyError) {
      console.error(
        "Download history tracking error:",
        historyError
      );
    }

    res.status(200).json({
      success: true,
      message: "Download link generated successfully.",
      downloadUrl,
      expiresIn: 60,
    });
  } catch (error) {
    console.error(
      "Download purchased product error:",
      error
    );

    res.status(500).json({
      message: "Could not generate download link.",
    });
  }
};