
import mongoose, { Schema, type Document } from "mongoose";

export interface ISellerApplication extends Document {
  userId: string;
  fullName: string;
  storeName: string;
  category: string;
  portfolioUrl?: string;
  message: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: string;
  reviewedAt?: Date;
}

const sellerApplicationSchema = new Schema<ISellerApplication>(
  {
    userId: { type: String, required: true, index: true },
    fullName: { type: String, required: true, trim: true },
    storeName: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    portfolioUrl: String,
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reviewedBy: String,
    reviewedAt: Date,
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
