import mongoose, { Schema, Document } from "mongoose";

export interface ICertificateCategory extends Document {
  name: string;
  slug: string;
  code: string;
  description: string;
  issuanceBasis: string;
  requiresEligibilityVerification: boolean;
  allowsInstantIssuance: boolean;
  defaultTemplateId?: mongoose.Types.ObjectId;
  icon: string;
  displayOrder: number;
  isActive: boolean;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CertificateCategorySchema = new Schema<ICertificateCategory>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, required: true, trim: true },
    issuanceBasis: { type: String, required: true, trim: true },
    requiresEligibilityVerification: { type: Boolean, default: false },
    allowsInstantIssuance: { type: Boolean, default: true },
    defaultTemplateId: { type: Schema.Types.ObjectId, ref: "CertificateTemplate" },
    icon: { type: String, default: "Award" },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: "certificate_categories",
  }
);

CertificateCategorySchema.index({ isActive: 1, isDeleted: 1, displayOrder: 1 });

export const CertificateCategory = mongoose.model<ICertificateCategory>(
  "CertificateCategory",
  CertificateCategorySchema
);
