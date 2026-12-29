import mongoose, { Schema, Document } from "mongoose";

export interface ICertificateTermsVersion extends Document {
  version: string;
  title: string;
  content: string;
  effectiveFrom: Date;
  isActive: boolean;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CertificateTermsVersionSchema = new Schema<ICertificateTermsVersion>(
  {
    version: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    effectiveFrom: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    collection: "certificate_terms_versions",
  }
);

export const CertificateTermsVersion = mongoose.model<ICertificateTermsVersion>(
  "CertificateTermsVersion",
  CertificateTermsVersionSchema
);
