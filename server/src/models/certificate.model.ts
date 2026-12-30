import mongoose, { Schema, Document } from "mongoose";

export interface ICertificate extends Document {
  certificateNumber: string;
  applicationId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  categoryId: mongoose.Types.ObjectId;
  serviceId: mongoose.Types.ObjectId;
  templateId?: mongoose.Types.ObjectId;
  recipientName: string;
  recipientEmail: string;
  courseName: string;
  categoryName: string;
  durationLabel: string;
  achievementDetails: string;
  issueDate: Date;
  expiryDate?: Date | null;
  signatoryName: string;
  signatoryTitle: string;
  issuingOrganization: string;
  verificationUrl: string;
  qrCodeDataUrl: string;
  pdfStoragePath: string;
  pdfFileName: string;
  pdfFileSizeBytes: number;
  pdfSha256: string;
  status: "valid" | "revoked" | "expired";
  revokedAt?: Date;
  revokedBy?: mongoose.Types.ObjectId;
  revocationReason?: string;
  generationAttempts: number;
  previousPdfVersions?: Array<{
    pdfStoragePath: string;
    pdfFileName: string;
    pdfSha256: string;
    archivedAt: Date;
  }>;
  issuedAt: Date;
  isImmutable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CertificateSchema = new Schema<ICertificate>(
  {
    certificateNumber: { type: String, required: true, unique: true, index: true },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "CertificateApplication",
      required: true,
      unique: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "CertificateCategory", required: true },
    serviceId: { type: Schema.Types.ObjectId, ref: "CertificateService", required: true },
    templateId: { type: Schema.Types.ObjectId, ref: "CertificateTemplate" },
    recipientName: { type: String, required: true, trim: true },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    courseName: { type: String, required: true, trim: true },
    categoryName: { type: String, required: true, trim: true },
    durationLabel: { type: String, required: true, trim: true },
    achievementDetails: { type: String, default: "" },
    issueDate: { type: Date, required: true, default: Date.now },
    expiryDate: { type: Date, default: null },
    signatoryName: { type: String, required: true },
    signatoryTitle: { type: String, required: true },
    issuingOrganization: { type: String, default: "Softverra Technologies" },
    verificationUrl: { type: String, required: true },
    qrCodeDataUrl: { type: String, required: true },
    pdfStoragePath: { type: String, required: true },
    pdfFileName: { type: String, required: true },
    pdfFileSizeBytes: { type: Number, required: true },
    pdfSha256: { type: String, required: true },
    status: {
      type: String,
      enum: ["valid", "revoked", "expired"],
      default: "valid",
      index: true,
    },
    revokedAt: { type: Date },
    revokedBy: { type: Schema.Types.ObjectId, ref: "User" },
    revocationReason: { type: String },
    generationAttempts: { type: Number, default: 1 },
    previousPdfVersions: [
      {
        pdfStoragePath: { type: String, required: true },
        pdfFileName: { type: String, required: true },
        pdfSha256: { type: String, required: true },
        archivedAt: { type: Date, default: Date.now },
      },
    ],
    issuedAt: { type: Date, default: Date.now },
    isImmutable: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: "certificates",
  }
);

CertificateSchema.index({ recipientEmail: 1, issuedAt: -1 });

export const Certificate = mongoose.model<ICertificate>("Certificate", CertificateSchema);
