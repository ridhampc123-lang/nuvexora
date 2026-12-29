import mongoose, { Schema, Document } from "mongoose";

export type StudentFeeAuditAction =
  | "FEE_PLAN_CREATED"
  | "FEE_PRICE_CHANGED"
  | "PHASE_ADDED"
  | "PHASE_UPDATED"
  | "PHASE_REMOVED"
  | "PHASE_WAIVED"
  | "PAYMENT_ORDER_CREATED"
  | "PAYMENT_CAPTURED"
  | "PAYMENT_FAILED"
  | "MANUAL_PAYMENT_RECORDED"
  | "PAYMENT_RECONCILED";

export interface IStudentFeeAuditLog extends Document {
  studentId: mongoose.Types.ObjectId;
  feePlanId?: mongoose.Types.ObjectId;
  actorUserId?: mongoose.Types.ObjectId;
  actorName: string;
  actorRole: string;
  action: StudentFeeAuditAction;
  phaseId?: string;
  phaseTitle?: string;
  previousValue?: Record<string, any>;
  newValue?: Record<string, any>;
  amountInr?: number;
  description: string;
  ipAddress: string;
  createdAt: Date;
}

const StudentFeeAuditLogSchema = new Schema<IStudentFeeAuditLog>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },
    feePlanId: {
      type: Schema.Types.ObjectId,
      ref: "StudentFeePlan",
      index: true,
    },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    actorName: { type: String, default: "System", trim: true },
    actorRole: { type: String, default: "SYSTEM", trim: true },
    action: {
      type: String,
      enum: [
        "FEE_PLAN_CREATED",
        "FEE_PRICE_CHANGED",
        "PHASE_ADDED",
        "PHASE_UPDATED",
        "PHASE_REMOVED",
        "PHASE_WAIVED",
        "PAYMENT_ORDER_CREATED",
        "PAYMENT_CAPTURED",
        "PAYMENT_FAILED",
        "MANUAL_PAYMENT_RECORDED",
        "PAYMENT_RECONCILED",
      ],
      required: true,
      index: true,
    },
    phaseId: { type: String },
    phaseTitle: { type: String, trim: true },
    previousValue: { type: Schema.Types.Mixed },
    newValue: { type: Schema.Types.Mixed },
    amountInr: { type: Number },
    description: { type: String, required: true, maxlength: 1000 },
    ipAddress: { type: String, default: "127.0.0.1" },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "student_fee_audit_logs",
  }
);

StudentFeeAuditLogSchema.index({ studentId: 1, createdAt: -1 });

export const StudentFeeAuditLog = mongoose.model<IStudentFeeAuditLog>(
  "StudentFeeAuditLog",
  StudentFeeAuditLogSchema
);
