import mongoose, { Schema, type Document } from "mongoose";

export type VerificationStatus =
  | "pending"
  | "approved"
  | "rejected";

export type VerificationDocumentType =
  | "national_id"
  | "passport"
  | "business_license"
  | "other";

export interface ISellerVerification extends Document {
  userId: string;
  fullName: string;
  storeName: string;
  documentType: VerificationDocumentType;
  documentUrl: string;
  additionalInfo?: string;
  status: VerificationStatus;
  reviewedBy?: string;
  reviewedAt?: Date;
  rejectionReason?: string;
}

const sellerVerificationSchema =
  new Schema<ISellerVerification>(
    {
      userId: {
        type: String,
        required: true,
        index: true,
      },
      fullName: {
        type: String,
        required: true,
        trim: true,
      },
      storeName: {
        type: String,
        required: true,
        trim: true,
      },
      documentType: {
        type: String,
        enum: [
          "national_id",
          "passport",
          "business_license",
          "other",
        ],
        required: true,
      },
      documentUrl: {
        type: String,
        required: true,
        trim: true,
      },
      additionalInfo: {
        type: String,
        trim: true,
        maxlength: 1000,
      },
      status: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "pending",
        index: true,
      },
      reviewedBy: String,
      reviewedAt: Date,
      rejectionReason: {
        type: String,
        trim: true,
        maxlength: 500,
      },
    },
    { timestamps: true }
  );

sellerVerificationSchema.index({
  userId: 1,
  status: 1,
});

const SellerVerification =
  mongoose.models.SellerVerification ||
  mongoose.model<ISellerVerification>(
    "SellerVerification",
    sellerVerificationSchema
  );

export default SellerVerification;