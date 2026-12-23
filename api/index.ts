import "dotenv/config";

import type { Request, Response } from "express";
import mongoose from "mongoose";
import app from "../src/app.js";

let connectionPromise: Promise<typeof mongoose> | null = null;

const connectToDatabase = async (): Promise<void> => {
  const mongoURI = process.env.MONGODB_URI;

  if (!mongoURI) {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoURI).catch((error) => {
      connectionPromise = null;
      throw error;
    });
  }

  await connectionPromise;
};

export default async function handler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    await connectToDatabase();
    app(req, res);
  } catch (error) {
    console.error("Serverless API error:", error);

    res.status(503).json({
      success: false,
      message: "Database connection failed.",
    });
  }
}