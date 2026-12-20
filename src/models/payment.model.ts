
import mongoose, { Schema, Document } from "mongoose";

export interface IPayment extends Document {
  orderId: string;
  buyerId: string;
  provider: "Stripe" | "SSLCommerz";
  transactionId?: string;
  amount: number;
  currency: string;
  status: "Pending" | "Paid" | "Failed" | "Refunded";
  providerSessionId?: string;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: { type: String, required: true, index: true },
    buyerId: { type: String, required: true, index: true },
    provider: {
      type: String,
      enum: ["Stripe", "SSLCommerz"],
      required: true,
    },
    transactionId: { type: String, sparse: true, unique: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "USD" },
    status: {
      type: String,
      enum: ["Pending", "Paid", "Failed", "Refunded"],
      default: "Pending",
      index: true,
    },
    providerSessionId: { type: String },
  },
  { timestamps: true }
);

const Payment =
  mongoose.models.Payment ||
  mongoose.model<IPayment>("Payment", paymentSchema);

export default Payment;
