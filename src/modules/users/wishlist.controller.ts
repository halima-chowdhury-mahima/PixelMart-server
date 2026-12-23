
import type { Request, Response } from "express";
import mongoose from "mongoose";
import Wishlist from "./wishlist.model.js";
import Product from "../products/product.model.js";

// GET /api/wishlist
export const getMyWishlist = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user!.id;

    const wishlist = await Wishlist.findOne({ userId }).lean();

    if (!wishlist || wishlist.productIds.length === 0) {
      res.status(200).json({
        success: true,
        data: [],
        total: 0,
      });
      return;
    }

    const products = await Product.find({
      _id: { $in: wishlist.productIds },
      status: "approved",
    }).select("-fileUrl -storageKey");

    res.status(200).json({
      success: true,
      data: products,
      total: products.length,
    });
  } catch (error) {
    console.error("Get wishlist error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve wishlist.",
    });
  }
};

// POST /api/wishlist/:productId
export const addToWishlist = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user!.id;
    const productId = req.params.productId;

    if (
      typeof productId !== "string" ||
      !mongoose.isValidObjectId(productId)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
      return;
    }

    const product = await Product.findOne({
      _id: productId,
      status: "approved",
    }).select("_id");

    if (!product) {
      res.status(404).json({
        success: false,
        message: "Approved product not found.",
      });
      return;
    }

    const wishlist = await Wishlist.findOneAndUpdate(
      { userId },
      {
        $addToSet: {
          productIds: productId,
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );

    res.status(200).json({
      success: true,
      message: "Product added to wishlist.",
      data: wishlist,
    });
  } catch (error) {
    console.error("Add wishlist error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add product to wishlist.",
    });
  }
};

// DELETE /api/wishlist/:productId
export const removeFromWishlist = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user!.id;
    const productId = req.params.productId;

    if (
      typeof productId !== "string" ||
      !mongoose.isValidObjectId(productId)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
      return;
    }

    await Wishlist.findOneAndUpdate(
      { userId },
      {
        $pull: {
          productIds: productId,
        },
      }
    );

    res.status(200).json({
      success: true,
      message: "Product removed from wishlist.",
    });
  } catch (error) {
    console.error("Remove wishlist error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove product from wishlist.",
    });
  }
};
