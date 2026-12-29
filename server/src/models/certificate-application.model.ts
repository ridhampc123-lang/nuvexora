import mongoose, { Schema, Document } from "mongoose";

export interface ISupportingDocument {
  key: string;
  fileId: string;
  originalName: string;
  storedName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

export interface ICertificateApplication extends Document {
  applicationReference: string;
  userId?: mongoose.Types.ObjectId;
  guestAccessTokenHash: string;
  fullName: string;
  email: string;
  mobile: string;
  categoryId: mongoose.Types.ObjectId;
  serviceId: mongoose.Types.ObjectId;
  templateId?: mongoose.Types.ObjectId;
  courseName: string;
  durationLabel: string;
  durationDays: number;
  certificateFormat: "digital" | "digital_and_hardcopy";
  relevantStartDate?: Date;
  relevantEndDate?: Date;
  achievementDetails?: string;
  customFields: Record<string, any>;
  supportingDocuments: ISupportingDocument[];
  priceSnapshot: {
    basePricePaise: number;
    durationPricePaise: number;
    formatPricePaise: number;
    totalPaise: number;
    currency: string;
    capturedAt: Date;
    serviceTitle: string;
    categoryName: string;
    durationLabel: string;
  };
  termsAcceptance: {
    termsVersionId?: mongoose.Types.ObjectId;
    version: string;
    acceptedAt: Date;
    ipAddress: string;
    applicantIdentity: string;
  };
  eligibilityVerified: boolean;
  status:
    | "draft"
    | "submitted"
    | "payment_pending"
    | "paid"
    | "generation_pending"
    | "issued"
    | "generation_failed"
    | "revoked"
    | "refunded"
    | "cancelled";
  paymentStatus:
    | "unpaid"
    | "created"
    | "pending"
    | "authorized"
    | "captured"
    | "failed"
    | "cancelled"
    | "refunded"
    | "partially_refunded";
  certificateId?: mongoose.Types.ObjectId;
  lastGenerationError?: string;
  internalNotes: Array<{
    note: string;
    addedBy: mongoose.Types.ObjectId;
    addedByName: string;
    addedAt: Date;
  }>;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CertificateApplicationSchema = new Schema<ICertificateApplication>(
  {
    applicationReference: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    guestAccessTokenHash: { type: String, required: true, select: false },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    mobile: { type: String, required: true, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "CertificateCategory", required: true, index: true },
    serviceId: { type: Schema.Types.ObjectId, ref: "CertificateService", required: true, index: true },
    templateId: { type: Schema.Types.ObjectId, ref: "CertificateTemplate" },
    courseName: { type: String, required: true, trim: true },
    durationLabel: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true, min: 1 },
    certificateFormat: {
      type: String,
      enum: ["digital", "digital_and_hardcopy"],
      default: "digital",
    },
    relevantStartDate: { type: Date },
    relevantEndDate: { type: Date },
    achievementDetails: { type: String, default: "" },
    customFields: { type: Schema.Types.Mixed, default: {} },
    supportingDocuments: [
      {
        key: { type: String, required: true },
        fileId: { type: String, required: true },
        originalName: { type: String, required: true },
        storedName: { type: String, required: true },
        relativePath: { type: String, required: true },
        mimeType: { type: String, required: true },
        sizeBytes: { type: Number, required: true },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    priceSnapshot: {
      basePricePaise: { type: Number, required: true },
      durationPricePaise: { type: Number, required: true },
      formatPricePaise: { type: Number, default: 0 },
      totalPaise: { type: Number, required: true },
      currency: { type: String, default: "INR" },
      capturedAt: { type: Date, default: Date.now },
      serviceTitle: { type: String, required: true },
      categoryName: { type: String, required: true },
      durationLabel: { type: String, required: true },
    },
    termsAcceptance: {
      termsVersionId: { type: Schema.Types.ObjectId, ref: "CertificateTermsVersion" },
      version: { type: String, required: true },
      acceptedAt: { type: Date, required: true },
      ipAddress: { type: String, default: "127.0.0.1" },
      applicantIdentity: { type: String, required: true },
    },
    eligibilityVerified: { type: Boolean, default: false },
    status: {
      type: String,
      enum: [
        "draft",
        "submitted",
        "payment_pending",
        "paid",
        "generation_pending",
        "issued",
        "generation_failed",
        "revoked",
        "refunded",
        "cancelled",
      ],
      default: "submitted",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: [
        "unpaid",
        "created",
        "pending",
        "authorized",
        "captured",
        "failed",
        "cancelled",
        "refunded",
        "partially_refunded",
      ],
      default: "unpaid",
      index: true,
    },
    certificateId: { type: Schema.Types.ObjectId, ref: "Certificate" },
    lastGenerationError: { type: String },
    internalNotes: [
      {
        note: { type: String, required: true },
        addedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        addedByName: { type: String, required: true },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: "certificate_applications",
  }
);

CertificateApplicationSchema.index({ email: 1, serviceId: 1, durationLabel: 1, status: 1 });
CertificateApplicationSchema.index({ createdAt: -1 });

export const CertificateApplication = mongoose.model<ICertificateApplication>(
  "CertificateApplication",
  CertificateApplicationSchema
);
