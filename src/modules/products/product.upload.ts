
import multer from "multer";
import type { Request, Response, NextFunction } from "express";

const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    if (!allowedTypes.includes(file.mimetype)) {
      callback(new Error("Only JPEG, PNG, WebP and GIF images are allowed."));
      return;
    }

    callback(null, true);
  },
});

export const uploadProductThumbnail = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  upload.single("image")(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      res.status(400).json({
        success: false,
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Image must be smaller than 5 MB."
            : error.message,
      });
      return;
    }

    if (error) {
      res.status(400).json({
        success: false,
        message: error.message || "Image upload failed.",
      });
      return;
    }

    next();
  });
};
