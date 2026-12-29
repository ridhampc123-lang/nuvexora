import mongoose, { Schema, Document } from "mongoose";

export interface ICertificateNumberSequence extends Document {
  prefix: string;
  year: number;
  currentSeq: number;
  updatedAt: Date;
}

const CertificateNumberSequenceSchema = new Schema<ICertificateNumberSequence>(
  {
    prefix: { type: String, required: true, uppercase: true, trim: true },
    year: { type: Number, required: true },
    currentSeq: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
    collection: "certificate_number_sequences",
  }
);

CertificateNumberSequenceSchema.index({ prefix: 1, year: 1 }, { unique: true });

export const CertificateNumberSequence = mongoose.model<ICertificateNumberSequence>(
  "CertificateNumberSequence",
  CertificateNumberSequenceSchema
);
