import mongoose, { Schema, Document } from "mongoose";

export type PermissionAuditAction =
  | "GRANT_PAGE"
  | "REVOKE_PAGE"
  | "UPDATE_ACTIONS"
  | "BULK_UPDATE"
  | "RESET_ACCESS"
  | "STATUS_CHANGE";

export interface IPermissionAuditLog extends Document {
  employeeId: mongoose.Types.ObjectId;
  targetUserId?: mongoose.Types.ObjectId;
  adminId: mongoose.Types.ObjectId;
  adminName?: string;
  adminEmail?: string;
  action: PermissionAuditAction;
  resourceKey: string;
  resourceName?: string;
  previousPermissions: any;
  newPermissions: any;
  revision: number;
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
}

const PermissionAuditLogSchema = new Schema<IPermissionAuditLog>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true, index: true },
    targetUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    adminName: { type: String, default: "" },
    adminEmail: { type: String, default: "" },
    action: {
      type: String,
      enum: ["GRANT_PAGE", "REVOKE_PAGE", "UPDATE_ACTIONS", "BULK_UPDATE", "RESET_ACCESS", "STATUS_CHANGE"],
      required: true,
    },
    resourceKey: { type: String, required: true, trim: true },
    resourceName: { type: String, default: "" },
    previousPermissions: { type: Schema.Types.Mixed, default: null },
    newPermissions: { type: Schema.Types.Mixed, default: null },
    revision: { type: Number, default: 1 },
    ipAddress: { type: String, default: "127.0.0.1" },
    userAgent: { type: String, default: "Unknown" },
    timestamp: { type: Date, default: Date.now, immutable: true },
  },
  { timestamps: false }
);

PermissionAuditLogSchema.index({ employeeId: 1, timestamp: -1 });

export const PermissionAuditLog = mongoose.model<IPermissionAuditLog>(
  "PermissionAuditLog",
  PermissionAuditLogSchema
);
