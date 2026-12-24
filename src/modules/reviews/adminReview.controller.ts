
import type { Request, Response } from "express";
import mongoose from "mongoose";

import Review from "./review.model.js";
import Product from "../products/product.model.js";

export const getAdminReviews = async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    const rating = req.query.rating;

    const filter: Record<string, unknown> = {};

    // Rating filter
    if (rating && rating !== "all") {
      const numericRating = Number(rating);

      if (
        !Number.isInteger(numericRating) ||
        numericRating < 1 ||
        numericRating > 5
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid rating filter.",
        });
      }

      filter.rating = numericRating;
    }

    // Search filter
    if (search) {
      // Escape special regex characters
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const searchRegex = new RegExp(escapedSearch, "i");

      const matchingProducts = await Product.find({
        title: searchRegex,
      })
        .select("_id")
        .lean();

      const productIds = matchingProducts.map((product) =>
        String(product._id)
      );

      const searchConditions: Record<string, unknown>[] = [
        { comment: searchRegex },
        { buyerId: searchRegex },
        { productId: { $in: productIds } },
      ];

      if (mongoose.isValidObjectId(search)) {
        searchConditions.push({
          _id: new mongoose.Types.ObjectId(search),
        });
      }

      filter.$or = searchConditions;
    }

    // Fetch reviews and total count
    const [total, reviews] = await Promise.all([
      Review.countDocuments(filter),

      Review.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    // Fetch related products
    const productIds = [
      ...new Set(reviews.map((review) => String(review.productId))),
    ];

    const products = await Product.find({
      _id: { $in: productIds },
    })
      .select("_id title thumbnail")
      .lean();

    const productMap = new Map(
      products.map((product) => [
        String(product._id),
        {
          title: product.title,
          thumbnail: product.thumbnail || "",
        },
      ])
    );

    // Attach product information to reviews
    const formattedReviews = reviews.map((review) => ({
      ...review,
      product:
        productMap.get(String(review.productId)) || {
          title: "Deleted product",
          thumbnail: "",
        },
    }));

    // Global review statistics
    const [totalReviews, verifiedReviews, ratingStats] =
      await Promise.all([
        Review.countDocuments(),

        Review.countDocuments({
          isVerifiedPurchase: true,
        }),

        Review.aggregate([
          {
            $group: {
              _id: "$rating",
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

    const ratingCounts = [1, 2, 3, 4, 5].map((value) => ({
      rating: value,
      count:
        ratingStats.find((item) => item._id === value)?.count || 0,
    }));

    const averageRating =
      totalReviews > 0
        ? Number(
            (
              ratingCounts.reduce(
                (sum, item) => sum + item.rating * item.count,
                0
              ) / totalReviews
            ).toFixed(2)
          )
        : 0;

    return res.status(200).json({
      success: true,

      // Frontend-compatible property
      reviews: formattedReviews,

      // Frontend-compatible property
      ratingStats: ratingCounts.map((item) => ({
        _id: item.rating,
        count: item.count,
      })),

      // Additional global statistics
      stats: {
        total: totalReviews,
        verified: verifiedReviews,
        averageRating,
        ratingCounts,
      },

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Admin reviews error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load reviews.",
    });
  }
};

export const deleteAdminReview = async (
  req: Request,
  res: Response
) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid review ID.",
      });
    }

    const review = await Review.findById(id);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found.",
      });
    }

    const productId = String(review.productId);

    // Delete review
    await review.deleteOne();

    // Recalculate product rating
    const ratingResult = await Review.aggregate([
      {
        $match: {
          productId,
        },
      },
      {
        $group: {
          _id: "$productId",
          averageRating: {
            $avg: "$rating",
          },
          reviewCount: {
            $sum: 1,
          },
        },
      },
    ]);

    const averageRating = ratingResult[0]?.averageRating || 0;
    const reviewCount = ratingResult[0]?.reviewCount || 0;

    await Product.updateOne(
      {
        _id: productId,
      },
      {
        $set: {
          averageRating: Number(averageRating.toFixed(2)),
          reviewCount,
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: "Review deleted successfully.",
    });
  } catch (error) {
    console.error("Delete admin review error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete review.",
    });
  }
};
