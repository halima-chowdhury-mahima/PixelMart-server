import mongoose, { Schema, type Document } from "mongoose";

export interface IDownloadHistory extends Document {
  buyerId: string;
  productId: string;
  accessedAt: Date;
}

const downloadHistorySchema = new Schema<IDownloadHistory>(
  {
    buyerId: {
      type: String,
      required: true,
      index: true,
    },
    productId: {
      type: String,
      required: true,
      index: true,
    },
    accessedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

downloadHistorySchema.index({
  buyerId: 1,
  accessedAt: -1,
});

downloadHistorySchema.index({
  buyerId: 1,
  productId: 1,
});

const DownloadHistory =
  mongoose.models.DownloadHistory ||
  mongoose.model<IDownloadHistory>(
    "DownloadHistory",
    downloadHistorySchema
  );

export default DownloadHistory;