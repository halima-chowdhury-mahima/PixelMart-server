
import mongoose, { Schema, Document } from "mongoose";

export interface IOrder extends Document {
  buyerId: string;
  items: {
    productId: string;
    sellerId: string;
    name: string;
    price: number;
    quantity: number;
  }[];
  subtotal: number;
  discount: number;
  platformFee: number;
  sellerEarnings: number;
  total: number;
  couponCode?: string;
  paymentStatus: "Pending" | "Paid" | "Failed" | "Refunded";
  status: "Pending" | "Processing" | "Completed" | "Cancelled";
}

const orderSchema = new Schema<IOrder>(
  {
    buyerId: { type: String, required: true, index: true },
    items: [
      {
        productId: { type: String, required: true },
        sellerId: { type: String, required: true },
        name: { type: String, required: true },
        price: { type: Number, required: true, min: 0 },
        quantity: { type: Number, default: 1, min: 1 },
      },
    ],
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    platformFee: { type: Number, required: true, min: 0 },
    sellerEarnings: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    couponCode: { type: String, uppercase: true },
    paymentStatus: {
      type: String,
      enum: ["Pending", "Paid", "Failed", "Refunded"],
      default: "Pending",
      index: true,
    },
    status: {
      type: String,
      enum: ["Pending", "Processing", "Completed", "Cancelled"],
      default: "Pending",
    },
  },
  { timestamps: true }
);

orderSchema.index({ buyerId: 1, createdAt: -1 });
orderSchema.index({ "items.sellerId": 1, createdAt: -1 });

const Order =
  mongoose.models.Order ||
  mongoose.model<IOrder>("Order", orderSchema);

export default Order;
