
import type { Request, Response } from "express";
import mongoose from "mongoose";
import Review from "./review.model.js";
import Order from "../orders/order.model.js";
import Product from "../products/product.model.js";

async function updateProductRating(productId: string) {
  const result = await Review.aggregate([
    { $match: { productId } },
    {
      $group: {
        _id: "$productId",
        averageRating: { $avg: "$rating" },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const averageRating = result[0]?.averageRating || 0;
  const reviewCount = result[0]?.reviewCount || 0;

  await Product.updateOne(
    { _id: productId },
    {
      $set: {
        averageRating: Number(averageRating.toFixed(2)),
        reviewCount,
      },
    }
  );
}

// Create a review — only after a successful purchase
export const createReview = async (req: Request, res: Response) => {
  try {
    const buyerId = req.user?.id;

    if (!buyerId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { productId, orderId, rating, comment } = req.body;

    if (
      !productId ||
      !orderId ||
      !mongoose.isValidObjectId(productId) ||
      !mongoose.isValidObjectId(orderId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid product and order IDs are required.",
      });
    }

    const numericRating = Number(rating);

    if (
      !Number.isInteger(numericRating) ||
      numericRating < 1 ||
      numericRating > 5
    ) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5.",
      });
    }

    if (
      typeof comment !== "string" ||
      comment.trim().length < 3 ||
      comment.trim().length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Comment must be between 3 and 2000 characters.",
      });
    }

    const [product, order] = await Promise.all([
      Product.findById(productId),
      Order.findOne({
        _id: orderId,
        buyerId,
        paymentStatus: "paid",
      }),
    ]);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    if (!order) {
      return res.status(403).json({
        success: false,
        message: "A paid order belonging to you is required.",
      });
    }

    const purchasedProduct = order.items.some(
      (item: { productId: string }) => item.productId === productId
    );

    if (!purchasedProduct) {
      return res.status(403).json({
        success: false,
        message: "This product is not part of the selected order.",
      });
    }

    const existingReview = await Review.findOne({
      productId,
      buyerId,
    });

    if (existingReview) {
      return res.status(409).json({
        success: false,
        message: "You have already reviewed this product.",
      });
    }

    const review = await Review.create({
      productId,
      buyerId,
      orderId,
      rating: numericRating,
      comment: comment.trim(),
      isVerifiedPurchase: true,
    });

    await updateProductRating(productId);

    return res.status(201).json({
      success: true,
      message: "Review submitted successfully.",
      data: review,
    });
  } catch (error: unknown) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "You have already reviewed this product.",
      });
    }

    console.error("Create review error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit review.",
    });
  }
};

// Get public reviews for a product
export const getProductReviews = async (
  req: Request,
  res: Response
) => {
  try {
    const productId = req.params.productId;

    if (
      typeof productId !== "string" ||
      !mongoose.isValidObjectId(productId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    const reviews = await Review.find({ productId })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: reviews,
    });
  } catch (error) {
    console.error("Get product reviews error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load reviews.",
    });
  }
};

// Get logged-in buyer's own reviews
export const getMyReviews = async (
  req: Request,
  res: Response
) => {
  try {
    const buyerId = req.user!.id;

    const reviews = await Review.find({ buyerId })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: reviews,
    });
  } catch (error) {
    console.error("Get buyer reviews error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve your reviews.",
    });
  }
};

// Update logged-in buyer's own review
export const updateMyReview = async (
  req: Request,
  res: Response
) => {
  try {
    const buyerId = req.user!.id;
    const id = req.params.id;

    if (
      typeof id !== "string" ||
      !mongoose.isValidObjectId(id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid review ID.",
      });
    }

    const { rating, comment } = req.body;

    const numericRating = Number(rating);

    if (
      !Number.isInteger(numericRating) ||
      numericRating < 1 ||
      numericRating > 5
    ) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5.",
      });
    }

    if (
      typeof comment !== "string" ||
      comment.trim().length < 3 ||
      comment.trim().length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Comment must be between 3 and 2000 characters.",
      });
    }

    const review = await Review.findOne({
      _id: id,
      buyerId,
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found or you do not have permission to update it.",
      });
    }

    review.rating = numericRating;
    review.comment = comment.trim();

    await review.save();
    await updateProductRating(review.productId);

    return res.status(200).json({
      success: true,
      message: "Review updated successfully.",
      data: review,
    });
  } catch (error) {
    console.error("Update review error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update review.",
    });
  }
};

// Delete logged-in buyer's own review
export const deleteMyReview = async (
  req: Request,
  res: Response
) => {
  try {
    const buyerId = req.user!.id;
    const id = req.params.id;

    if (
      typeof id !== "string" ||
      !mongoose.isValidObjectId(id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid review ID.",
      });
    }

    const review = await Review.findOneAndDelete({
      _id: id,
      buyerId,
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found or you do not have permission to delete it.",
      });
    }

    await updateProductRating(review.productId);

    return res.status(200).json({
      success: true,
      message: "Review deleted successfully.",
    });
  } catch (error) {
    console.error("Delete review error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete review.",
    });
  }
};
