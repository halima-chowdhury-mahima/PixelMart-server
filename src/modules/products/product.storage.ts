
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";
import { r2, R2_BUCKET } from "../../config/r2.js";

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB

export const ALLOWED_DIGITAL_TYPES: Record<string, string> = {
  "application/pdf": ".pdf",
  "application/zip": ".zip",
  "application/x-zip-compressed": ".zip",
  "application/vnd.rar": ".rar",
  "application/octet-stream": ".bin",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.ms-powerpoint": ".ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
};

export const createPrivateUpload = async (
  sellerId: string,
  fileName: string,
  contentType: string
) => {
  const extension = ALLOWED_DIGITAL_TYPES[contentType];

  if (!extension) {
    throw new Error("This digital file type is not allowed.");
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
  const storageKey = `products/${sellerId}/${randomUUID()}${extension}`;

  const command = new PutObjectCommand({
    Bucket: R2_BUCKET,
    Key: storageKey,
    ContentType: contentType,
    Metadata: {
      originalname: safeName,
      sellerid: sellerId,
    },
  });

  const uploadUrl = await getSignedUrl(r2, command, {
    expiresIn: 300,
  });

  return {
    uploadUrl,
    storageKey,
    expiresIn: 300,
    maxFileSize: MAX_FILE_SIZE,
  };
};

export const verifyPrivateUpload = async (
  storageKey: string,
  sellerId: string
) => {
  if (!storageKey.startsWith(`products/${sellerId}/`)) {
    throw new Error("Invalid storage key.");
  }

  const result = await r2.send(
    new HeadObjectCommand({
      Bucket: R2_BUCKET,
      Key: storageKey,
    })
  );

  if (!result.ContentLength || result.ContentLength > MAX_FILE_SIZE) {
    await deletePrivateFile(storageKey);
    throw new Error("File is empty or exceeds the 100 MB limit.");
  }

  if (!result.ContentType || !ALLOWED_DIGITAL_TYPES[result.ContentType]) {
    await deletePrivateFile(storageKey);
    throw new Error("Uploaded file type is not allowed.");
  }

  return {
    fileSize: result.ContentLength,
    fileType: result.ContentType,
  };
};

export const createPrivateDownload = async (storageKey: string) => {
  return getSignedUrl(
    r2,
    new GetObjectCommand({
      Bucket: R2_BUCKET,
      Key: storageKey,
      ResponseContentDisposition: "attachment",
    }),
    { expiresIn: 60 }
  );
};

export const deletePrivateFile = async (storageKey: string) => {
  await r2.send(
    new DeleteObjectCommand({
      Bucket: R2_BUCKET,
      Key: storageKey,
    })
  );
};
