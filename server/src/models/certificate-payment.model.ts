import mongoose, { Schema, Document } from "mongoose";

export interface ICertificatePayment extends Document {
  applicationId: mongoose.Types.ObjectId;
  applicationReference: string;
  userId?: mongoose.Types.ObjectId;
  applicantEmail: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  amountPaise: number;
  currency: string;
  status:
    | "created"
    | "pending"
    | "authorized"
    | "captured"
    | "failed"
    | "cancelled"
    | "refunded"
    | "partially_refunded";
  method?: string;
  verificationStatus:
    | "unverified"
    | "signature_verified"
    | "api_verified"
    | "webhook_verified"
    | "failed";
  capturedAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  refundId?: string;
  refundAmountPaise?: number;
  refundReason?: string;
  refundedAt?: Date;
  webhookEventIds: string[];
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const CertificatePaymentSchema = new Schema<ICertificatePayment>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "CertificateApplication",
      required: true,
      index: true,
    },
    applicationReference: { type: String, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    applicantEmail: { type: String, required: true, lowercase: true, trim: true },
    razorpayOrderId: { type: String, required: true, unique: true, index: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true, index: true },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR", uppercase: true },
    status: {
      type: String,
      enum: [
        "created",
        "pending",
        "authorized",
        "captured",
        "failed",
        "cancelled",
        "refunded",
        "partially_refunded",
      ],
      default: "created",
      index: true,
    },
    method: { type: String },
    verificationStatus: {
      type: String,
      enum: ["unverified", "signature_verified", "api_verified", "webhook_verified", "failed"],
      default: "unverified",
    },
    capturedAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String },
    refundId: { type: String },
    refundAmountPaise: { type: Number },
    refundReason: { type: String },
    refundedAt: { type: Date },
    webhookEventIds: [{ type: String }],
    metadata: { type: Schema.Types.Mixed },
  },
  {
    timestamps: true,
    collection: "certificate_payments",
  }
);

CertificatePaymentSchema.index({ createdAt: -1, status: 1 });
CertificatePaymentSchema.index(
  { applicationId: 1 },
  { unique: true, partialFilterExpression: { status: "created" } }
);

export const CertificatePayment = mongoose.model<ICertificatePayment>(
  "CertificatePayment",
  CertificatePaymentSchema
);
