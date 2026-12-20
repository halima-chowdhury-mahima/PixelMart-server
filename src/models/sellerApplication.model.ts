
import mongoose, { Schema, Document } from "mongoose";

export interface ISellerApplication extends Document {
  userId: string;
  fullName: string;
  storeName: string;
  email: string;
  category: string;
  portfolioUrl?: string;
  message: string;
  status: "Pending" | "Approved" | "Rejected";
  reviewedBy?: string;
  reviewedAt?: Date;
}

const sellerApplicationSchema = new Schema<ISellerApplication>(
  {
    userId: { type: String, required: true, index: true },
    fullName: { type: String, required: true },
    storeName: { type: String, required: true },
    email: { type: String, required: true },
    category: { type: String, required: true },
    portfolioUrl: { type: String },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
      index: true,
    },
    reviewedBy: { type: String },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

sellerApplicationSchema.index({ userId: 1, status: 1 });

const SellerApplication =
  mongoose.models.SellerApplication ||
  mongoose.model<ISellerApplication>(
    "SellerApplication",
    sellerApplicationSchema
  );

export default SellerApplication;
