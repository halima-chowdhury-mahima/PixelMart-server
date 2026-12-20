
import mongoose, { Schema, Document } from "mongoose";

export interface IWishlist extends Document {
  buyerId: string;
  productIds: string[];
}

const wishlistSchema = new Schema<IWishlist>(
  {
    buyerId: { type: String, required: true, unique: true },
    productIds: [{ type: String }],
  },
  { timestamps: true }
);

const Wishlist =
  mongoose.models.Wishlist ||
  mongoose.model<IWishlist>("Wishlist", wishlistSchema);

export default Wishlist;
