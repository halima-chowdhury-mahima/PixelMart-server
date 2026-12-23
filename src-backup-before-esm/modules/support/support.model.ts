
import mongoose, { Schema, type Document, type Model } from "mongoose";

export type SupportStatus = "new" | "in_progress" | "resolved";

export interface ISupportMessage extends Document {
  name: string;
  email: string;
  subject: string;
  message: string;
  status: SupportStatus;
  createdAt: Date;
  updatedAt: Date;
}

const supportMessageSchema = new Schema<ISupportMessage>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      enum: [
        "General Inquiry",
        "Order Support",
        "Seller Application",
        "Payment Issue",
        "Other",
      ],
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 5000,
    },
    status: {
      type: String,
      enum: ["new", "in_progress", "resolved"],
      default: "new",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

supportMessageSchema.index({ createdAt: -1 });
supportMessageSchema.index({ email: 1 });
supportMessageSchema.index({
  name: "text",
  email: "text",
  subject: "text",
  message: "text",
});

const SupportMessage: Model<ISupportMessage> =
  mongoose.models.SupportMessage ||
  mongoose.model<ISupportMessage>("SupportMessage", supportMessageSchema);

export default SupportMessage;
