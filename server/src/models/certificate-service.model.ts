import mongoose, { Schema, Document } from "mongoose";

export interface ICertificateDurationOption {
  label: string;
  days: number;
  priceInr: number;
  pricePaise: number;
  isActive: boolean;
}

export interface ICertificateDynamicField {
  key: string;
  label: string;
  type: "text" | "textarea" | "date" | "select" | "number" | "url";
  required: boolean;
  placeholder?: string;
  options?: string[];
  helpText?: string;
}

export interface ICertificateRequiredDocument {
  key: string;
  label: string;
  required: boolean;
  maxSizeMb: number;
  allowedExtensions: string[];
  helpText?: string;
}

export interface ICertificateService extends Document {
  categoryId: mongoose.Types.ObjectId;
  title: string;
  slug: string;
  code: string;
  courseName: string;
  description: string;
  durations: ICertificateDurationOption[];
  basePricePaise: number;
  formatPricing: {
    digitalPaise: number;
    hardCopyPaise: number;
  };
  requiredFields: ICertificateDynamicField[];
  requiredDocuments: ICertificateRequiredDocument[];
  eligibilityRequirements: string;
  templateId?: mongoose.Types.ObjectId;
  termsVersionId?: mongoose.Types.ObjectId;
  validityPolicy: {
    hasExpiry: boolean;
    validityMonths: number | null;
    renewalAllowed: boolean;
    policySummary: string;
  };
  numberingPrefix: string;
  instantIssuance: boolean;
  requiresDates: boolean;
  requiresAchievementDetails: boolean;
  isActive: boolean;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CertificateServiceSchema = new Schema<ICertificateService>(
  {
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "CertificateCategory",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    courseName: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    durations: [
      {
        label: { type: String, required: true, trim: true },
        days: { type: Number, required: true, min: 1 },
        priceInr: { type: Number, required: true, min: 0 },
        pricePaise: { type: Number, required: true, min: 0 },
        isActive: { type: Boolean, default: true },
      },
    ],
    basePricePaise: { type: Number, required: true, min: 0, default: 0 },
    formatPricing: {
      digitalPaise: { type: Number, default: 0, min: 0 },
      hardCopyPaise: { type: Number, default: 0, min: 0 },
    },
    requiredFields: [
      {
        key: { type: String, required: true, trim: true },
        label: { type: String, required: true, trim: true },
        type: {
          type: String,
          enum: ["text", "textarea", "date", "select", "number", "url"],
          default: "text",
        },
        required: { type: Boolean, default: false },
        placeholder: { type: String, default: "" },
        options: [{ type: String }],
        helpText: { type: String, default: "" },
      },
    ],
    requiredDocuments: [
      {
        key: { type: String, required: true, trim: true },
        label: { type: String, required: true, trim: true },
        required: { type: Boolean, default: false },
        maxSizeMb: { type: Number, default: 5 },
        allowedExtensions: [{ type: String }],
        helpText: { type: String, default: "" },
      },
    ],
    eligibilityRequirements: { type: String, default: "" },
    templateId: { type: Schema.Types.ObjectId, ref: "CertificateTemplate" },
    termsVersionId: { type: Schema.Types.ObjectId, ref: "CertificateTermsVersion" },
    validityPolicy: {
      hasExpiry: { type: Boolean, default: false },
      validityMonths: { type: Number, default: null },
      renewalAllowed: { type: Boolean, default: false },
      policySummary: {
        type: String,
        default: "Lifetime validity unless revoked by Softverra Technologies.",
      },
    },
    numberingPrefix: { type: String, default: "NUV-CERT", uppercase: true, trim: true },
    instantIssuance: { type: Boolean, default: true },
    requiresDates: { type: Boolean, default: false },
    requiresAchievementDetails: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: "certificate_services",
  }
);

CertificateServiceSchema.index({ categoryId: 1, isActive: 1, isDeleted: 1 });

export const CertificateService = mongoose.model<ICertificateService>(
  "CertificateService",
  CertificateServiceSchema
);
