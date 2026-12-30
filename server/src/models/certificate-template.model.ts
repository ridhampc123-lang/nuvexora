import mongoose, { Schema, Document } from "mongoose";

export interface ICertificateTemplate extends Document {
  name: string;
  slug: string;
  layoutType: "classic_corporate" | "modern_executive" | "internship_formal" | "achievement_gold";
  primaryColor: string;
  accentColor: string;
  organizationName: string;
  headerTitle: string;
  subtitle: string;
  bodyTemplate: string;
  footerText: string;
  signatoryName: string;
  signatoryTitle: string;
  showDuration: boolean;
  showQrCode: boolean;
  isDefault: boolean;
  isActive: boolean;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CertificateTemplateSchema = new Schema<ICertificateTemplate>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    layoutType: {
      type: String,
      enum: ["classic_corporate", "modern_executive", "internship_formal", "achievement_gold"],
      default: "classic_corporate",
    },
    primaryColor: { type: String, default: "#0F172A" },
    accentColor: { type: String, default: "#1D4ED8" },
    organizationName: { type: String, default: "Softverra Technologies" },
    headerTitle: { type: String, default: "CERTIFICATE" },
    subtitle: { type: String, default: "OF COMPLETION & ACHIEVEMENT" },
    bodyTemplate: {
      type: String,
      default:
        "This is to certify that {{recipientName}} has successfully completed {{courseName}} ({{durationLabel}}) under Softverra Technologies.",
    },
    footerText: {
      type: String,
      default: "Verify authenticity at softverra.tech/verify using the certificate ID or QR code.",
    },
    signatoryName: { type: String, default: "Authorized Signatory" },
    signatoryTitle: { type: String, default: "Director of Engineering & Training, Softverra Technologies" },
    showDuration: { type: Boolean, default: true },
    showQrCode: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: "certificate_templates",
  }
);

export const CertificateTemplate = mongoose.model<ICertificateTemplate>(
  "CertificateTemplate",
  CertificateTemplateSchema
);
