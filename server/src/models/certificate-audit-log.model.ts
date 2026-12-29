import mongoose, { Schema, Document } from "mongoose";

export interface ICertificateAuditLog extends Document {
  actorId?: mongoose.Types.ObjectId;
  actorRole: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  metadata?: Record<string, any>;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
}

const CertificateAuditLogSchema = new Schema<ICertificateAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    actorRole: { type: String, default: "GUEST" },
    actorEmail: { type: String },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    description: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
    ipAddress: { type: String, default: "127.0.0.1" },
    userAgent: { type: String, default: "Unknown" },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "certificate_audit_logs",
  }
);

CertificateAuditLogSchema.index({ createdAt: -1 });

export const CertificateAuditLog = mongoose.model<ICertificateAuditLog>(
  "CertificateAuditLog",
  CertificateAuditLogSchema
);
