import mongoose, { Schema, Document } from "mongoose";

export interface IStudentAuditLog extends Document {
  actorUserId?: mongoose.Types.ObjectId;
  actorName: string;
  actorRole: string;
  studentId?: mongoose.Types.ObjectId;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, any>;
  ipAddress: string;
  createdAt: Date;
}

const StudentAuditLogSchema = new Schema<IStudentAuditLog>(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    actorName: { type: String, default: "System" },
    actorRole: { type: String, default: "SYSTEM" },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", index: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true },
    entityId: { type: String },
    details: { type: Schema.Types.Mixed },
    ipAddress: { type: String, default: "127.0.0.1" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

StudentAuditLogSchema.index({ createdAt: -1 });

export const StudentAuditLog = mongoose.model<IStudentAuditLog>(
  "StudentAuditLog",
  StudentAuditLogSchema
);
