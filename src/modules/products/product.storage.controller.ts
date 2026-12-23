
import type { Request, Response } from "express";
import {
  createPrivateUpload,
  verifyPrivateUpload,
} from "./product.storage.js";

export const createDigitalUploadUrl = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { fileName, contentType } = req.body;

    if (
      typeof fileName !== "string" ||
      !fileName.trim() ||
      typeof contentType !== "string"
    ) {
      res.status(400).json({
        success: false,
        message: "File name and content type are required.",
      });
      return;
    }

    const result = await createPrivateUpload(
      req.user!.id,
      fileName.trim(),
      contentType
    );

    res.status(201).json({
      success: true,
      message: "Private upload URL created.",
      data: result,
    });
  } catch (error) {
    console.error("Create digital upload URL error:", error);

    res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Could not create upload URL.",
    });
  }
};

export const confirmDigitalUpload = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { storageKey } = req.body;

    if (
      typeof storageKey !== "string" ||
      !storageKey.startsWith(`products/${req.user!.id}/`)
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid storage key.",
      });
      return;
    }

    const result = await verifyPrivateUpload(
      storageKey,
      req.user!.id
    );

    res.status(200).json({
      success: true,
      message: "Digital file uploaded and verified.",
      data: {
        storageKey,
        fileSize: result.fileSize,
        fileType: result.fileType,
      },
    });
  } catch (error) {
    console.error("Confirm digital upload error:", error);

    res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Could not verify uploaded file.",
    });
  }
};
