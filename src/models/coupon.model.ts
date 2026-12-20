
import mongoose, { Schema, Document } from "mongoose";

export interface ICoupon extends Document {
  code: string;
  discountType: "Percentage" | "Fixed";
  discountValue: number;
  minimumPurchase: number;
  maximumDiscount?: number;
  usageLimit: number;
  usedCount: number;
  expiresAt: Date;
  isActive: boolean;
}

const couponSchema = new Schema<ICoupon>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    discountType: {
      type: String,
      enum: ["Percentage", "Fixed"],
      required: true,
    },
    discountValue: { type: Number, required: true, min: 0 },
    minimumPurchase: { type: Number, default: 0, min: 0 },
    maximumDiscount: { type: Number, min: 0 },
    usageLimit: { type: Number, default: 100, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const Coupon =
  mongoose.models.Coupon ||
  mongoose.model<ICoupon>("Coupon", couponSchema);

export default Coupon;
