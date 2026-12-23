
import type { Request, Response } from "express";
import SupportMessage from "./support.model.js";

const allowedSubjects = [
  "General Inquiry",
  "Order Support",
  "Seller Application",
  "Payment Issue",
  "Other",
];

export const createSupportMessage = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { name, email, subject, message } = req.body as {
      name?: string;
      email?: string;
      subject?: string;
      message?: string;
    };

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

    if (cleanName.length < 2 || cleanName.length > 120) {
      res.status(400).json({
        success: false,
        message: "Name must be between 2 and 120 characters.",
      });
      return;
    }

    if (
      cleanEmail.length > 254 ||
      !emailPattern.test(cleanEmail)
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
      return;
    }

    if (!allowedSubjects.includes(cleanSubject)) {
      res.status(400).json({
        success: false,
        message: "Please select a valid subject.",
      });
      return;
    }

    if (
      cleanMessage.length < 10 ||
      cleanMessage.length > 5000
    ) {
      res.status(400).json({
        success: false,
        message: "Message must be between 10 and 5000 characters.",
      });
      return;
    }

    const supportMessage = await SupportMessage.create({
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
    });

    res.status(201).json({
      success: true,
      message: "Your support message has been submitted successfully.",
      data: {
        id: supportMessage._id,
        status: supportMessage.status,
        createdAt: supportMessage.createdAt,
      },
    });
  } catch (error) {
    console.error("Create support message error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to submit your message right now. Please try again.",
    });
  }
};
