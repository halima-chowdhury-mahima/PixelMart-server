
import type { Request, Response } from "express";
import mongoose from "mongoose";
import Product from "./product.model.js";

import Order from "../orders/order.model.js";
import Notification from "../users/notification.model.js";
import {
  verifyPrivateUpload,
  deletePrivateFile,
} from "./product.storage.js";

// Never expose private storage keys or legacy public file URLs.
const safeProduct = (product: any) => {
  const data = product.toObject ? product.toObject() : { ...product };
  delete data.storageKey;
  delete data.fileUrl;
  return data;
};

const validImageUrl = (value: unknown): value is string => {
  if (typeof value !== "string") return false;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

// Get approved products
export const getProducts = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { status: "approved" };

    const category =
      typeof req.query.category === "string"
        ? req.query.category.trim()
        : "";

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    const fileType =
      typeof req.query.fileType === "string"
        ? req.query.fileType.trim()
        : "";

    if (category && category !== "All") {
      filter.category = category;
    }

    if (search) {
      filter.$text = { $search: search };
    }

    // Filter by digital product file type
    if (fileType && fileType !== "all") {
      filter.fileType = fileType;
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

      if (minPrice !== undefined) priceFilter.$gte = minPrice;
      if (maxPrice !== undefined) priceFilter.$lte = maxPrice;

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

    const [products, total, categories, fileTypes] = await Promise.all([
      Product.find(filter)
        .select("-fileUrl -storageKey")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),

      Product.countDocuments(filter),

      Product.distinct("category", { status: "approved" }),

      Product.distinct("fileType", { status: "approved" }),
    ]);

    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      success: true,
      data: products,

      categories: categories
        .filter((item): item is string => typeof item === "string")
        .sort((a, b) => a.localeCompare(b)),

      fileTypes: fileTypes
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

// Get one approved product
export const getProductById = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
      return;
    }

    const product = await Product.findOne({
      _id: id,
      status: "approved",
    }).select("-fileUrl -storageKey");

    if (!product) {
      res.status(404).json({
        success: false,
        message: "Product not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.error("Get product error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve product.",
    });
  }
};

// Create a new digital product
export const createProduct = async (
  req: Request,
  res: Response
): Promise<void> => {
  let uploadedStorageKey: string | undefined;

  try {
    const {
      title,
      sellerName,
      shortDescription,
      description,
      category,
      price,
      compareAtPrice,
      thumbnail,
      previewImages,
      storageKey,
      tags,
    } = req.body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof sellerName !== "string" ||
      !sellerName.trim() ||
      sellerName.trim().length > 60 ||
      typeof shortDescription !== "string" ||
      !shortDescription.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof category !== "string" ||
      !category.trim() ||
      price === undefined ||
      !validImageUrl(thumbnail) ||
      typeof storageKey !== "string"
    ) {
      res.status(400).json({
        success: false,
        message:
          "Please provide title, seller/store name, short description, description, category, price, thumbnail and uploaded digital file. Seller/store name must be 1-60 characters.",
      });
      return;
    }

    const numericPrice = Number(price);

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      res.status(400).json({
        success: false,
        message: "Invalid product price.",
      });
      return;
    }

    let numericCompareAtPrice: number | undefined;

    if (compareAtPrice !== undefined && compareAtPrice !== "") {
      numericCompareAtPrice = Number(compareAtPrice);

      if (
        !Number.isFinite(numericCompareAtPrice) ||
        numericCompareAtPrice <= numericPrice
      ) {
        res.status(400).json({
          success: false,
          message: "Compare-at price must be greater than regular price.",
        });
        return;
      }
    }

    const sellerId = req.user!.id;

    // Verify actual uploaded file from private R2 storage.
    const file = await verifyPrivateUpload(storageKey, sellerId);
    uploadedStorageKey = storageKey;

    const images = Array.isArray(previewImages)
      ? previewImages
      : [];

    if (
      images.length > 5 ||
      !images.every(validImageUrl)
    ) {
      res.status(400).json({
        success: false,
        message: "Provide up to 5 valid preview image URLs.",
      });
      return;
    }

    const productTags = Array.isArray(tags)
      ? tags
          .filter((tag: unknown) => typeof tag === "string")
          .map((tag: string) => tag.trim())
          .filter(Boolean)
          .slice(0, 15)
      : [];

    const slug =
      `${title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")}-${Date.now()}`;

    const product = await Product.create({
      title: title.trim(),
      slug,
      sellerName: sellerName.trim(),
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      category: category.trim(),
      price: numericPrice,
      compareAtPrice: numericCompareAtPrice,
      thumbnail,
      previewImages: images,
      storageKey,
      fileType: file.fileType,
      fileSize: file.fileSize,
      sellerId,
      tags: productTags,
      status: "pending",
    });

    uploadedStorageKey = undefined;

    res.status(201).json({
      success: true,
      message: "Product submitted for admin approval.",
      data: safeProduct(product),
    });
  } catch (error) {
    console.error("Create product error:", error);

    if (uploadedStorageKey) {
      try {
        await deletePrivateFile(uploadedStorageKey);
      } catch (cleanupError) {
        console.error("R2 cleanup error:", cleanupError);
      }
    }

    res.status(500).json({
      success: false,
      message: "Failed to create product.",
    });
  }
};

// Get seller's own products
export const getMyProducts = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const products = await Product.find({
      sellerId: req.user!.id,
    })
      .select("-fileUrl -storageKey")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: products,
    });
  } catch (error) {
    console.error("Get seller products error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve your products.",
    });
  }
};

// Update seller's own product
export const updateMyProduct = async (
  req: Request,
  res: Response
): Promise<void> => {
  let newStorageKey: string | undefined;

  try {
    const id = req.params.id;

    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
      return;
    }

    const product = await Product.findOne({
      _id: id,
      sellerId: req.user!.id,
    }).select("+storageKey");

    if (!product) {
      res.status(404).json({
        success: false,
        message: "Product not found or you do not own this product.",
      });
      return;
    }

    const {
      title,
      sellerName,
      shortDescription,
      description,
      category,
      price,
      compareAtPrice,
      thumbnail,
      previewImages,
      tags,
      storageKey,
    } = req.body;

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        res.status(400).json({
          success: false,
          message: "Invalid product title.",
        });
        return;
      }
      product.title = title.trim();
    }

    // Update seller/store name
    if (sellerName !== undefined) {
      if (
        typeof sellerName !== "string" ||
        !sellerName.trim() ||
        sellerName.trim().length > 60
      ) {
        res.status(400).json({
          success: false,
          message: "Seller/store name must be between 1 and 60 characters.",
        });
        return;
      }

      product.sellerName = sellerName.trim();
    }

    if (shortDescription !== undefined) {
      if (
        typeof shortDescription !== "string" ||
        !shortDescription.trim()
      ) {
        res.status(400).json({
          success: false,
          message: "Invalid short description.",
        });
        return;
      }
      product.shortDescription = shortDescription.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string" || !description.trim()) {
        res.status(400).json({
          success: false,
          message: "Invalid product description.",
        });
        return;
      }
      product.description = description.trim();
    }

    if (category !== undefined) {
      if (typeof category !== "string" || !category.trim()) {
        res.status(400).json({
          success: false,
          message: "Invalid product category.",
        });
        return;
      }
      product.category = category.trim();
    }

    if (price !== undefined) {
      const numericPrice = Number(price);

      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        res.status(400).json({
          success: false,
          message: "Invalid product price.",
        });
        return;
      }

      product.price = numericPrice;
    }

    if (compareAtPrice !== undefined) {
      if (compareAtPrice === "") {
        product.compareAtPrice = undefined;
      } else {
        const numericCompareAtPrice = Number(compareAtPrice);

        if (
          !Number.isFinite(numericCompareAtPrice) ||
          numericCompareAtPrice <= product.price
        ) {
          res.status(400).json({
            success: false,
            message: "Compare-at price must be greater than regular price.",
          });
          return;
        }

        product.compareAtPrice = numericCompareAtPrice;
      }
    }

    if (thumbnail !== undefined) {
      if (!validImageUrl(thumbnail)) {
        res.status(400).json({
          success: false,
          message: "Invalid thumbnail URL.",
        });
        return;
      }
      product.thumbnail = thumbnail;
    }

    if (previewImages !== undefined) {
      if (
        !Array.isArray(previewImages) ||
        previewImages.length > 5 ||
        !previewImages.every(validImageUrl)
      ) {
        res.status(400).json({
          success: false,
          message: "Provide up to 5 valid preview image URLs.",
        });
        return;
      }
      product.previewImages = previewImages;
    }

    if (tags !== undefined) {
      if (!Array.isArray(tags)) {
        res.status(400).json({
          success: false,
          message: "Tags must be an array.",
        });
        return;
      }

      product.tags = tags
        .filter((tag: unknown) => typeof tag === "string")
        .map((tag: string) => tag.trim())
        .filter(Boolean)
        .slice(0, 15);
    }

    const oldStorageKey = product.storageKey;

    if (storageKey !== undefined) {
      if (typeof storageKey !== "string") {
        res.status(400).json({
          success: false,
          message: "Invalid storage key.",
        });
        return;
      }

      const file = await verifyPrivateUpload(
        storageKey,
        req.user!.id
      );

      newStorageKey = storageKey;
      product.storageKey = storageKey;
      product.fileType = file.fileType;
      product.fileSize = file.fileSize;
    }

    // Any seller edit requires fresh admin approval.
    product.status = "pending";

    await product.save();

    if (newStorageKey && oldStorageKey && oldStorageKey !== newStorageKey) {
      try {
        await deletePrivateFile(oldStorageKey);
      } catch (cleanupError) {
        console.error("Old R2 file cleanup error:", cleanupError);
      }
    }

    newStorageKey = undefined;

    res.status(200).json({
      success: true,
      message: "Product updated and sent for approval.",
      data: safeProduct(product),
    });
  } catch (error) {
    console.error("Update product error:", error);

    if (newStorageKey) {
      try {
        await deletePrivateFile(newStorageKey);
      } catch (cleanupError) {
        console.error("New R2 file cleanup error:", cleanupError);
      }
    }

    res.status(500).json({
      success: false,
      message: "Failed to update product.",
    });
  }
};

// Delete seller's own product
export const deleteMyProduct = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
      return;
    }

    const product = await Product.findOne({
      _id: id,
      sellerId: req.user!.id,
    }).select("+storageKey");

    if (!product) {
      res.status(404).json({
        success: false,
        message: "Product not found or you do not own this product.",
      });
      return;
    }

    await Product.deleteOne({
      _id: id,
      sellerId: req.user!.id,
    });

    if (product.storageKey) {
      try {
        await deletePrivateFile(product.storageKey);
      } catch (cleanupError) {
        console.error("R2 file deletion error:", cleanupError);
      }
    }

    res.status(200).json({
      success: true,
      message: "Product deleted successfully.",
    });
  } catch (error) {
    console.error("Delete product error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete product.",
    });
  }
};

// Admin product moderation
export const moderateProduct = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = req.params.id;
    const { status } = req.body;

    if (
      typeof id !== "string" ||
      !mongoose.isValidObjectId(id)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
      return;
    }

    if (status !== "approved" && status !== "rejected") {
      res.status(400).json({
        success: false,
        message: "Status must be approved or rejected.",
      });
      return;
    }

    const previousProduct = await Product.findById(id).select(
      "status"
    );

    if (!previousProduct) {
      res.status(404).json({
        success: false,
        message: "Product not found.",
      });
      return;
    }

    const previousStatus = previousProduct.status;

    const product = await Product.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true, runValidators: true }
    ).select("-fileUrl -storageKey");

    if (!product) {
      res.status(404).json({
        success: false,
        message: "Product not found.",
      });
      return;
    }

    // Notify previous paid buyers after re-approval.
    // First-time approval has no previous buyers to notify.
    if (status === "approved" && previousStatus !== "approved") {
      const paidOrders = await Order.find({
        paymentStatus: "paid",
        "items.productId": id,
      }).select("buyerId");

      const buyerIds = [
        ...new Set(
          paidOrders
            .map((order) => order.buyerId)
            .filter((buyerId) => Boolean(buyerId))
        ),
      ];

      if (buyerIds.length > 0) {
        await Notification.insertMany(
          buyerIds.map((buyerId) => ({
            userId: buyerId,
            title: "Purchased product updated",
            message: `${product.title} has been updated and approved. You can view the latest version in your purchases.`,
            type: "product_update",
            link: `/products/${id}`,
            isRead: false,
          }))
        );
      }
    }

    res.status(200).json({
      success: true,
      message: `Product ${status} successfully.`,
      data: product,
    });
  } catch (error) {
    console.error("Moderate product error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to moderate product.",
    });
  }
};

// Upload product thumbnail to ImgBB
export const uploadProductThumbnailImage = async (
  req: Request,
  res: Response
): Promise<void> => {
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

    const imageBlob = new Blob(
      [new Uint8Array(req.file.buffer)],
      { type: req.file.mimetype }
    );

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

// Get products for admin moderation
export const getAdminProducts = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const status = ["pending", "approved", "rejected"].includes(
      String(req.query.status)
    )
      ? String(req.query.status)
      : undefined;

    const filter: Record<string, unknown> = {};

    if (status) {
      filter.status = status;
    }

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { category: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { sellerName: { $regex: search, $options: "i" } },
      ];
    }

    const [products, total] = await Promise.all([
      Product.find(filter)
        .select("-fileUrl -storageKey")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Product.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get admin products error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve admin products.",
    });
  }
};
