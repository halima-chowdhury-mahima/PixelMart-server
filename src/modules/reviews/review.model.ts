
import mongoose, { Schema, type Document } from "mongoose";

export interface IReview extends Document {
  productId: string;
  buyerId: string;
  orderId: string;
  rating: number;
  comment: string;
  isVerifiedPurchase: boolean;
}

const reviewSchema = new Schema<IReview>(
  {
    productId: { type: String, required: true, index: true },
    buyerId: { type: String, required: true },
    orderId: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
    isVerifiedPurchase: { type: Boolean, default: false },
  },
  { timestamps: true }
);

reviewSchema.index({ productId: 1, buyerId: 1 }, { unique: true });

const Review =
  mongoose.models.Review ||
  mongoose.model<IReview>("Review", reviewSchema);

export default Review;
