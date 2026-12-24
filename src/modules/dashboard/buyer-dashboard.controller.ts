import type { Request, Response } from "express";

import Order from "../orders/order.model.js";
import Review from "../reviews/review.model.js";
import Product from "../products/product.model.js";
import DownloadHistory from "../downloads/download-history.model.js";

export const getBuyerDashboardOverview = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const buyerId = req.user!.id;

    // Only successfully paid and completed orders.
    const paidOrderFilter = {
      buyerId,
      paymentStatus: "paid",
      status: "completed",
    };

    const [
      orderStats,
      uniqueProducts,
      totalReviews,
      recentOrders,
      recentHistory,
    ] = await Promise.all([
      // Total purchases and total spending.
      Order.aggregate([
        {
          $match: paidOrderFilter,
        },
        {
          $group: {
            _id: null,
            totalPurchases: { $sum: 1 },
            totalSpent: { $sum: "$total" },
          },
        },
      ]),

      // Unique purchased products.
      Order.aggregate([
        {
          $match: paidOrderFilter,
        },
        {
          $unwind: "$items",
        },
        {
          $group: {
            _id: "$items.productId",
          },
        },
        {
          $count: "total",
        },
      ]),

      // Total reviews written by this buyer.
      Review.countDocuments({
        buyerId,
      }),

      // Latest 5 purchases.
      Order.find(paidOrderFilter)
        .sort({ createdAt: -1 })
        .limit(5)
        .select(
          "items subtotal discount platformFee total paymentMethod paymentStatus status createdAt"
        )
        .lean(),

      // Latest 10 accessed products.
      DownloadHistory.find({
        buyerId,
      })
        .sort({ accessedAt: -1 })
        .limit(30)
        .lean(),
    ]);

    const stats = orderStats[0] || {
      totalPurchases: 0,
      totalSpent: 0,
    };

    const totalDownloadableProducts =
      uniqueProducts[0]?.total || 0;

    // Keep only the latest access record per product.
    const uniqueHistory = new Map<
      string,
      (typeof recentHistory)[number]
    >();

    for (const history of recentHistory) {
      if (!uniqueHistory.has(history.productId)) {
        uniqueHistory.set(history.productId, history);
      }
    }

    const latestDownloads = Array.from(
      uniqueHistory.values()
    ).slice(0, 10);

    const productIds = latestDownloads.map(
      (item) => item.productId
    );

    const products = await Product.find({
      _id: { $in: productIds },
    })
      .select("title thumbnail category fileType fileSize")
      .lean();

    const productMap = new Map(
      products.map((product) => [
        product._id.toString(),
        product,
      ])
    );

    const recentlyAccessed = latestDownloads
      .map((history) => {
        const product = productMap.get(history.productId);

        if (!product) {
          return null;
        }

        return {
          productId: history.productId,
          title: product.title,
          thumbnail: product.thumbnail,
          category: product.category,
          fileType: product.fileType,
          fileSize: product.fileSize,
          accessedAt: history.accessedAt,
        };
      })
      .filter(Boolean);

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalPurchases: stats.totalPurchases,
          totalDownloadableProducts,
          totalSpent: stats.totalSpent,
          totalReviews,
        },
        recentPurchases: recentOrders,
        recentlyAccessed,
      },
    });
  } catch (error) {
    console.error("Buyer dashboard overview error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve buyer dashboard overview.",
    });
  }
};
