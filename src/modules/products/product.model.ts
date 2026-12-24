
import mongoose, { Schema, type Document } from "mongoose";

export interface IProduct extends Document {
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  category: string;
  sellerName?: string;
  price: number;
  compareAtPrice?: number;
  thumbnail: string;
  previewImages: string[];
  storageKey: string;
  fileType: string;
  fileSize: number;
  sellerId: string;
  status: "pending" | "approved" | "rejected";
  tags: string[];
  totalSales: number;
  averageRating: number;
  reviewCount: number;
  isFeatured: boolean;
}

const productSchema = new Schema<IProduct>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },

    shortDescription: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },

    description: { type: String, required: true },

    category: { type: String, required: true, index: true },

    // Optional for compatibility with existing products.
    // New products must provide this field through the controller.
    sellerName: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },

    price: { type: Number, required: true, min: 0 },

    compareAtPrice: { type: Number, min: 0 },

    thumbnail: { type: String, required: true },

    previewImages: {
      type: [String],
      default: [],
    },

    // Private R2 object identifier. Never expose this publicly.
    storageKey: { type: String, required: true, select: false },

    fileType: { type: String, required: true },

    fileSize: { type: Number, required: true, min: 1 },

    sellerId: { type: String, required: true, index: true },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    tags: [{ type: String, trim: true }],

    totalSales: { type: Number, default: 0 },

    averageRating: { type: Number, default: 0 },

    reviewCount: { type: Number, default: 0 },

    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

productSchema.index({
  title: "text",
  description: "text",
  shortDescription: "text",
  tags: "text",
});

productSchema.index({ status: 1, totalSales: -1 });
productSchema.index({ category: 1, price: 1 });

const Product =
  mongoose.models.Product ||
  mongoose.model<IProduct>("Product", productSchema);

export default Product;
