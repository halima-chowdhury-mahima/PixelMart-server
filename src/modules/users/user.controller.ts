
import type { Request, Response } from "express";
import mongoose from "mongoose";

type ManagedRole = "Buyer" | "Seller";

const getUserCollection = () => {
  const db = mongoose.connection.db;

  if (!db) {
    throw new Error("MongoDB connection is not available.");
  }

  return db.collection("user");
};

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/admin/users
export const getAllUsers = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const collection = getUserCollection();

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    const role =
      typeof req.query.role === "string"
        ? req.query.role
        : "all";

    const filter: Record<string, unknown> = {};

    if (["Buyer", "Seller", "Admin"].includes(role)) {
      filter.role = role;
    } else if (role !== "all") {
      res.status(400).json({
        success: false,
        message: "Invalid role filter.",
      });
      return;
    }

    if (search) {
      const searchRegex = new RegExp(escapeRegex(search), "i");

      filter.$or = [
        { name: searchRegex },
        { email: searchRegex },
      ];
    }

    // Global statistics (independent of search and pagination)
    const buyerFilter = {
      $or: [
        { role: "Buyer" },
        { role: { $exists: false } },
        { role: null },
      ],
    };

    const [
      users,
      total,
      totalUsers,
      buyers,
      sellers,
      admins,
    ] = await Promise.all([
      collection
        .find(filter)
        .project({
          _id: 1,
          id: 1,
          name: 1,
          email: 1,
          image: 1,
          role: 1,
          emailVerified: 1,
          createdAt: 1,
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),

      collection.countDocuments(filter),
      collection.countDocuments({}),
      collection.countDocuments(buyerFilter),
      collection.countDocuments({ role: "Seller" }),
      collection.countDocuments({ role: "Admin" }),
    ]);

    const formattedUsers = users.map((user) => ({
      id: String(user.id ?? user._id),
      name: user.name ?? "",
      email: user.email ?? "",
      image: user.image ?? null,
      role: user.role ?? "Buyer",
      emailVerified: user.emailVerified ?? false,
      createdAt: user.createdAt ?? null,
    }));

    res.status(200).json({
      success: true,
      data: formattedUsers,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },

      stats: {
        totalUsers,
        buyers,
        sellers,
        admins,
      },
    });
  } catch (error) {
    console.error("Get users error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve users.",
    });
  }
};

// PATCH /api/admin/users/:id/role
export const updateUserRole = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    const { role } = req.body as { role?: ManagedRole };

    if (!id || typeof id !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
      return;
    }

    if (role !== "Buyer" && role !== "Seller") {
      res.status(400).json({
        success: false,
        message: "Only Buyer and Seller roles can be assigned.",
      });
      return;
    }

    if (req.user?.id === id) {
      res.status(403).json({
        success: false,
        message: "You cannot change your own role.",
      });
      return;
    }

    const collection = getUserCollection();

    const userFilter: Record<string, unknown> = {
      $or: [{ id }, { _id: id }],
    };

    if (mongoose.Types.ObjectId.isValid(id)) {
      userFilter.$or = [
        { id },
        { _id: new mongoose.Types.ObjectId(id) },
        { _id: id },
      ];
    }

    const existingUser = await collection.findOne(userFilter);

    if (!existingUser) {
      res.status(404).json({
        success: false,
        message: "User not found.",
      });
      return;
    }

    if (existingUser.role === "Admin") {
      res.status(403).json({
        success: false,
        message: "Admin accounts cannot be modified here.",
      });
      return;
    }

    await collection.updateOne(userFilter, {
      $set: { role },
    });

    res.status(200).json({
      success: true,
      message: `User role updated to ${role}.`,
      data: {
        id: String(existingUser.id ?? existingUser._id),
        role,
      },
    });
  } catch (error) {
    console.error("Update user role error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update user role.",
    });
  }
};
