import mongoose, { Schema, Document } from "mongoose";

export interface ICertificateCorrectionRequest extends Document {
  certificateId: mongoose.Types.ObjectId;
  applicationId: mongoose.Types.ObjectId;
  certificateNumber: string;
  applicantEmail: string;
  userId?: mongoose.Types.ObjectId;
  requestedFields: {
    recipientName?: string;
    courseName?: string;
    durationLabel?: string;
    achievementDetails?: string;
  };
  reason: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedByName?: string;
  reviewNotes?: string;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CertificateCorrectionRequestSchema = new Schema<ICertificateCorrectionRequest>(
  {
    certificateId: { type: Schema.Types.ObjectId, ref: "Certificate", required: true, index: true },
    applicationId: { type: Schema.Types.ObjectId, ref: "CertificateApplication", required: true, index: true },
    certificateNumber: { type: String, required: true },
    applicantEmail: { type: String, required: true, lowercase: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    requestedFields: {
      recipientName: { type: String, trim: true },
      courseName: { type: String, trim: true },
      durationLabel: { type: String, trim: true },
      achievementDetails: { type: String, trim: true },
    },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedByName: { type: String },
    reviewNotes: { type: String },
    reviewedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: "certificate_correction_requests",
  }
);

export const CertificateCorrectionRequest = mongoose.model<ICertificateCorrectionRequest>(
  "CertificateCorrectionRequest",
  CertificateCorrectionRequestSchema
);
