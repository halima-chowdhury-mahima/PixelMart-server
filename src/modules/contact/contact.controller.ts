
import type { Request, Response } from "express";
import mongoose from "mongoose";
import ContactMessage, { type ContactStatus } from "./contact.model.js";

const allowedStatuses: ContactStatus[] = [
  "New",
  "In Progress",
  "Resolved",
];

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Public: submit a contact message
export const createContactMessage = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { name, email, subject, message, website } = req.body ?? {};

    // Honeypot field: ordinary users should leave this empty.
    if (typeof website === "string" && website.trim()) {
      res.status(400).json({
        success: false,
        message: "Unable to submit this message.",
      });
      return;
    }

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof subject !== "string" ||
      typeof message !== "string"
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide all required contact information.",
      });
      return;
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      !cleanName ||
      !cleanEmail ||
      !cleanSubject ||
      !cleanMessage
    ) {
      res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
      return;
    }

    if (
      cleanName.length > 100 ||
      cleanEmail.length > 254 ||
      cleanSubject.length > 100 ||
      cleanMessage.length > 5000
    ) {
      res.status(400).json({
        success: false,
        message: "One or more fields exceed the allowed length.",
      });
      return;
    }

    if (!emailPattern.test(cleanEmail)) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
      return;
    }

    const contactMessage = await ContactMessage.create({
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
    });

    res.status(201).json({
      success: true,
      message: "Your message was received successfully.",
      data: {
        id: contactMessage._id,
        status: contactMessage.status,
        createdAt: contactMessage.createdAt,
      },
    });
  } catch (error) {
    console.error("Create contact message error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to submit your message right now.",
    });
  }
};

// Admin: list contact messages with pagination, search and status filter
export const getAdminContactMessages = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const pageValue = Number(req.query.page);
    const limitValue = Number(req.query.limit);

    const page =
      Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;

    const limit =
      Number.isInteger(limitValue) && limitValue > 0
        ? Math.min(limitValue, 50)
        : 10;

    const skip = (page - 1) * limit;

    const status =
      typeof req.query.status === "string"
        ? req.query.status
        : "All";

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 100)
        : "";

    if (status !== "All" && !allowedStatuses.includes(status as ContactStatus)) {
      res.status(400).json({
        success: false,
        message: "Invalid contact status filter.",
      });
      return;
    }

    const filter: Record<string, unknown> = {};

    if (status !== "All") {
      filter.status = status;
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
        { subject: { $regex: safeSearch, $options: "i" } },
        { message: { $regex: safeSearch, $options: "i" } },
      ];
    }

    const [messages, total, newCount, inProgressCount, resolvedCount] =
      await Promise.all([
        ContactMessage.find(filter)
          .select("-__v")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),

        ContactMessage.countDocuments(filter),

        ContactMessage.countDocuments({ status: "New" }),
        ContactMessage.countDocuments({ status: "In Progress" }),
        ContactMessage.countDocuments({ status: "Resolved" }),
      ]);

    res.status(200).json({
      success: true,
      data: messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats: {
        new: newCount,
        inProgress: inProgressCount,
        resolved: resolvedCount,
        total: newCount + inProgressCount + resolvedCount,
      },
    });
  } catch (error) {
    console.error("Get admin contact messages error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load support messages.",
    });
  }
};

// Admin: view one message
export const getAdminContactMessageById = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawId = req.params.id;
const id = Array.isArray(rawId) ? rawId[0] : rawId;

if (!id || !mongoose.Types.ObjectId.isValid(id)) {
  res.status(400).json({
    success: false,
    message: "Invalid ID.",
  });
  return;
}

    const message = await ContactMessage.findById(id).select("-__v");

    if (!message) {
      res.status(404).json({
        success: false,
        message: "Contact message not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: message,
    });
  } catch (error) {
    console.error("Get contact message details error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load this contact message.",
    });
  }
};


// Admin: update message status
export const updateContactMessageStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawId = req.params.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;

    const { status } = req.body ?? {};

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid contact message ID.",
      });
      return;
    }

    if (
      typeof status !== "string" ||
      !allowedStatuses.includes(status as ContactStatus)
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid status.",
      });
      return;
    }

    const update: {
      status: ContactStatus;
      resolvedAt?: Date | null;
    } = {
      status: status as ContactStatus,
      resolvedAt: status === "Resolved" ? new Date() : null,
    };

    const updatedMessage = await ContactMessage.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true }
    ).select("-__v");

    if (!updatedMessage) {
      res.status(404).json({
        success: false,
        message: "Contact message not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Support status updated successfully.",
      data: updatedMessage,
    });
  } catch (error) {
    console.error("Update contact status error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update support status.",
    });
  }
};


// Admin: save an internal note (not an email reply)
export const updateContactMessageNote = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawId = req.params.id;
const id = Array.isArray(rawId) ? rawId[0] : rawId;

const { adminNote } = req.body ?? {};

if (!id || !mongoose.Types.ObjectId.isValid(id)) {
  res.status(400).json({
    success: false,
    message: "Invalid contact message ID.",
  });
  return;
}

    if (
      typeof adminNote !== "string" ||
      adminNote.trim().length > 2000
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide a note of up to 2000 characters.",
      });
      return;
    }

    const updatedMessage = await ContactMessage.findByIdAndUpdate(
      id,
      { $set: { adminNote: adminNote.trim() } },
      { new: true, runValidators: true }
    ).select("-__v");

    if (!updatedMessage) {
      res.status(404).json({
        success: false,
        message: "Contact message not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Internal note saved successfully.",
      data: updatedMessage,
    });
  } catch (error) {
    console.error("Save contact admin note error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to save the internal note.",
    });
  }
};
