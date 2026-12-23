import type { Request, Response } from "express";
import Profile from "./profile.model.js";

// Get logged-in user's profile
export const getMyProfile = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;

    const profile = await Profile.findOne({ userId }).lean();

    res.status(200).json({
      success: true,
      data: profile || {
        userId,
        location: "",
        bio: "",
      },
    });
  } catch (error) {
    console.error("Get profile error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve profile.",
    });
  }
};

// Update logged-in user's profile
export const updateMyProfile = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const { location, bio } = req.body;

    const updates: { location?: string; bio?: string } = {};

    if (location !== undefined) {
      if (typeof location !== "string" || location.length > 120) {
        res.status(400).json({
          success: false,
          message: "Location must be a string of 120 characters or fewer.",
        });
        return;
      }

      updates.location = location.trim();
    }

    if (bio !== undefined) {
      if (typeof bio !== "string" || bio.length > 500) {
        res.status(400).json({
          success: false,
          message: "Bio must be a string of 500 characters or fewer.",
        });
        return;
      }

      updates.bio = bio.trim();
    }

    if (Object.keys(updates).length === 0) {
      res.status(400).json({
        success: false,
        message: "Please provide profile information to update.",
      });
      return;
    }

    const profile = await Profile.findOneAndUpdate(
      { userId },
      {
        $set: updates,
        $setOnInsert: { userId },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );

    res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data: profile,
    });
  } catch (error) {
    console.error("Update profile error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update profile.",
    });
  }
};