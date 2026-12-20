
import mongoose, { Schema, Document } from "mongoose";

export interface IProduct extends Document {
  name: string;
  slug: string;
  description: string;
  category: string;
  price: number;
  images: string[];
  digitalFileUrl: string;
  sellerId: string;
  status: "Pending" | "Approved" | "Rejected";
  totalSales: number;
  averageRating: number;
  totalReviews: number;
  tags: string[];
  isFeatured: boolean;
}

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    category: { type: String, required: true, index: true },
    price: { type: Number, required: true, min: 0 },
    images: [{ type: String }],
    digitalFileUrl: { type: String, required: true },
    sellerId: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
      index: true,
    },
    totalSales: { type: Number, default: 0, min: 0 },
    averageRating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
    tags: [{ type: String }],
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

productSchema.index({ name: "text", description: "text", tags: "text" });
productSchema.index({ status: 1, totalSales: -1 });
productSchema.index({ category: 1, price: 1 });

const Product =
  mongoose.models.Product ||
  mongoose.model<IProduct>("Product", productSchema);

export default Product;
