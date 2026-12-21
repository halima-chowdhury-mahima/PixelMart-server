
import type { Request, Response } from "express";
import mongoose from "mongoose";
import Product from "./product.model";

export const getProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {
      status: "approved",
    };

    const category =
      typeof req.query.category === "string"
        ? req.query.category.trim()
        : "";

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    if (category && category !== "All") {
      filter.category = category;
    }

    if (search) {
      filter.$text = { $search: search };
    }

    const minPrice =
      req.query.minPrice !== undefined
        ? Number(req.query.minPrice)
        : undefined;

    const maxPrice =
      req.query.maxPrice !== undefined
        ? Number(req.query.maxPrice)
        : undefined;

    if (
      (minPrice !== undefined &&
        (!Number.isFinite(minPrice) || minPrice < 0)) ||
      (maxPrice !== undefined &&
        (!Number.isFinite(maxPrice) || maxPrice < 0))
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide valid price values.",
      });
      return;
    }

    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      res.status(400).json({
        success: false,
        message: "Minimum price cannot exceed maximum price.",
      });
      return;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};

      if (minPrice !== undefined) {
        priceFilter.$gte = minPrice;
      }

      if (maxPrice !== undefined) {
        priceFilter.$lte = maxPrice;
      }

      filter.price = priceFilter;
    }

    const minRating =
      req.query.minRating !== undefined
        ? Number(req.query.minRating)
        : 0;

    if (
      !Number.isFinite(minRating) ||
      minRating < 0 ||
      minRating > 5
    ) {
      res.status(400).json({
        success: false,
        message: "Minimum rating must be between 0 and 5.",
      });
      return;
    }

    if (minRating > 0) {
      filter.averageRating = { $gte: minRating };
    }

    const sortOptions: Record<string, Record<string, 1 | -1>> = {
      featured: { isFeatured: -1, createdAt: -1 },
      popular: { totalSales: -1, createdAt: -1 },
      lowPrice: { price: 1 },
      highPrice: { price: -1 },
      newest: { createdAt: -1 },
      rating: { averageRating: -1, reviewCount: -1 },
    };

    const sortKey = String(req.query.sort || "newest");
    const sort = sortOptions[sortKey] || sortOptions.newest;

    const [products, total, categories] = await Promise.all([
      Product.find(filter)
        .select("-fileUrl")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),

      Product.countDocuments(filter),

      Product.distinct("category", { status: "approved" }),
    ]);

    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      success: true,
      data: products,
      categories: categories
        .filter((item): item is string => typeof item === "string")
        .sort((a, b) => a.localeCompare(b)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Get products error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve products.",
    });
  }
};

export const getProductById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid product ID." });
      return;
    }

    const product = await Product.findOne({
      _id: id,
      status: "approved",
    }).select("-fileUrl");

    if (!product) {
      res.status(404).json({ success: false, message: "Product not found." });
      return;
    }

    res.status(200).json({ success: true, data: product });
  } catch (error) {
    console.error("Get product error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve product." });
  }
};

export const createProduct = async (req: Request, res: Response) => {
  try {
    const {
      title,
      description,
      category,
      price,
      compareAtPrice,
      thumbnail,
      fileUrl,
      tags,
    } = req.body;

    if (
      !title ||
      !description ||
      !category ||
      price === undefined ||
      !thumbnail ||
      !fileUrl
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide all required product fields.",
      });
      return;
    }

    const numericPrice = Number(price);

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      res.status(400).json({ success: false, message: "Invalid product price." });
      return;
    }

    const slug =
      `${String(title)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")}-${Date.now()}`;

    const product = await Product.create({
      title: String(title).trim(),
      slug,
      description: String(description),
      category: String(category),
      price: numericPrice,
      compareAtPrice:
        compareAtPrice === undefined ? undefined : Number(compareAtPrice),
      thumbnail: String(thumbnail),
      fileUrl: String(fileUrl),
      sellerId: req.user!.id,
      tags: Array.isArray(tags) ? tags.map(String) : [],
      status: "pending",
    });

    res.status(201).json({
      success: true,
      message: "Product submitted for admin approval.",
      data: product,
    });
  } catch (error) {
    console.error("Create product error:", error);
    res.status(500).json({ success: false, message: "Failed to create product." });
  }
};

export const getMyProducts = async (req: Request, res: Response) => {
  try {
    const products = await Product.find({ sellerId: req.user!.id })
      .select("-fileUrl")
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: products });
  } catch (error) {
    console.error("Get seller products error:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve your products." });
  }
};

export const updateMyProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid product ID." });
      return;
    }

    const allowedFields = [
      "title",
      "description",
      "category",
      "price",
      "compareAtPrice",
      "thumbnail",
      "tags",
    ];

    const updates: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.price !== undefined) {
      const price = Number(updates.price);
      if (!Number.isFinite(price) || price < 0) {
        res.status(400).json({ success: false, message: "Invalid product price." });
        return;
      }
      updates.price = price;
    }

    updates.status = "pending";

    const product = await Product.findOneAndUpdate(
      { _id: id, sellerId: req.user!.id },
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-fileUrl");

    if (!product) {
      res.status(404).json({
        success: false,
        message: "Product not found or you do not own this product.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Product updated and sent for approval.",
      data: product,
    });
  } catch (error) {
    console.error("Update product error:", error);
    res.status(500).json({ success: false, message: "Failed to update product." });
  }
};

export const deleteMyProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid product ID." });
      return;
    }

    const product = await Product.findOneAndDelete({
      _id: id,
      sellerId: req.user!.id,
    });

    if (!product) {
      res.status(404).json({
        success: false,
        message: "Product not found or you do not own this product.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Product deleted successfully.",
    });
  } catch (error) {
    console.error("Delete product error:", error);
    res.status(500).json({ success: false, message: "Failed to delete product." });
  }
};

export const moderateProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid product ID." });
      return;
    }

    if (status !== "approved" && status !== "rejected") {
      res.status(400).json({
        success: false,
        message: "Status must be approved or rejected.",
      });
      return;
    }

    const product = await Product.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true, runValidators: true }
    ).select("-fileUrl");

    if (!product) {
      res.status(404).json({ success: false, message: "Product not found." });
      return;
    }

    res.status(200).json({
      success: true,
      message: `Product ${status} successfully.`,
      data: product,
    });
  } catch (error) {
    console.error("Moderate product error:", error);
    res.status(500).json({ success: false, message: "Failed to moderate product." });
  }
};

export const uploadProductThumbnailImage = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        message: "Please select an image to upload.",
      });
      return;
    }

    const apiKey = process.env.IMGBB_API_KEY;

    if (!apiKey) {
      res.status(500).json({
        success: false,
        message: "Image upload service is not configured.",
      });
      return;
    }

    const formData = new FormData();

    const imageBlob = new Blob([new Uint8Array(req.file.buffer)], {
      type: req.file.mimetype,
    });

    formData.append("image", imageBlob, req.file.originalname);

    const response = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        body: formData,
      }
    );

    const result = (await response.json()) as {
      success: boolean;
      data?: {
        url?: string;
        display_url?: string;
      };
      error?: {
        message?: string;
      };
    };

    if (!response.ok || !result.success || !result.data?.url) {
      res.status(502).json({
        success: false,
        message: result.error?.message || "ImgBB image upload failed.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Product image uploaded successfully.",
      data: {
        thumbnail: result.data.url,
        displayUrl: result.data.display_url || result.data.url,
      },
    });
  } catch (error) {
    console.error("ImgBB upload error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to upload product image.",
    });
  }
};
