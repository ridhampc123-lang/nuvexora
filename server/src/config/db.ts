import mongoose from "mongoose";
import { getValidatedMongoUri, redactMongoUri } from "./security.config.js";

export const connectDB = async (): Promise<void> => {
  const mongoUri = getValidatedMongoUri();
  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(`[MongoDB] Connected: ${conn.connection.host} / ${conn.connection.name}`);
  } catch (error: any) {
    console.error(
      `[MongoDB Error] Failed to connect to ${redactMongoUri(mongoUri)}:`,
      error?.message || "Connection error"
    );
    process.exit(1);
  }
};
