
import mongoose, { Schema, type Document } from "mongoose";

const orderItemSchema = new Schema(
  {
    productId: { type: String, required: true },
    title: { type: String, required: true },
    sellerId: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, default: 1, min: 1 },
  },
  { _id: false }
);

export interface IOrder extends Document {
  buyerId: string;
  items: {
    productId: string;
    title: string;
    sellerId: string;
    price: number;
    quantity: number;
  }[];
  subtotal: number;
  discount: number;
  platformFee: number;
  sellerEarnings: number;
  total: number;
  couponCode?: string;
  paymentMethod: "stripe" | "sslcommerz";
  paymentStatus: "pending" | "paid" | "failed" | "refunded";
  paymentIntentId?: string;
  status: "pending" | "completed" | "cancelled";
}

const orderSchema = new Schema<IOrder>(
  {
    buyerId: { type: String, required: true, index: true },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0 },
    platformFee: { type: Number, required: true },
    sellerEarnings: { type: Number, required: true },
    total: { type: Number, required: true },
    couponCode: String,
    paymentMethod: {
      type: String,
      enum: ["stripe", "sslcommerz"],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
      index: true,
    },
    paymentIntentId: { type: String, sparse: true },
    status: {
      type: String,
      enum: ["pending", "completed", "cancelled"],
      default: "pending",
      index: true,
    },
  },
  { timestamps: true }
);

orderSchema.index({ buyerId: 1, createdAt: -1 });

const Order =
  mongoose.models.Order || mongoose.model<IOrder>("Order", orderSchema);

export default Order;
