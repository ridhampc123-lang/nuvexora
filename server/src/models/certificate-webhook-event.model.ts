import mongoose, { Schema, Document } from "mongoose";

export interface ICertificateWebhookEvent extends Document {
  eventId: string;
  eventType: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  payload: Record<string, any>;
  status: "processed" | "ignored" | "failed";
  error?: string;
  processedAt: Date;
}

const CertificateWebhookEventSchema = new Schema<ICertificateWebhookEvent>(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    eventType: { type: String, required: true },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String, index: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ["processed", "ignored", "failed"],
      default: "processed",
    },
    error: { type: String },
    processedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
    collection: "certificate_webhook_events",
  }
);

export const CertificateWebhookEvent = mongoose.model<ICertificateWebhookEvent>(
  "CertificateWebhookEvent",
  CertificateWebhookEventSchema
);
