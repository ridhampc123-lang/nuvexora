import mongoose, { Schema, Document } from "mongoose";

export type StudentFeePaymentStatus =
  | "created"
  | "pending"
  | "authorized"
  | "captured"
  | "failed"
  | "cancelled"
  | "refunded";

export interface IStudentFeePayment extends Document {
  studentId: mongoose.Types.ObjectId;
  studentCode: string;
  studentName: string;
  studentEmail: string;
  feePlanId: mongoose.Types.ObjectId;
  phaseId: mongoose.Types.ObjectId;
  phaseNumber: number;
  phaseTitle: string;
  paymentSource: "razorpay" | "manual";
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  referenceNumber?: string;
  amountPaise: number;
  amountInr: number;
  currency: string;
  method?: string;
  status: StudentFeePaymentStatus;
  verificationStatus:
    | "unverified"
    | "signature_verified"
    | "api_verified"
    | "admin_recorded"
    | "failed";
  capturedAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  notes?: string;
  recordedBy?: mongoose.Types.ObjectId;
  recordedByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const StudentFeePaymentSchema = new Schema<IStudentFeePayment>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },
    studentCode: { type: String, required: true, trim: true, uppercase: true },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, required: true, lowercase: true, trim: true },
    feePlanId: {
      type: Schema.Types.ObjectId,
      ref: "StudentFeePlan",
      required: true,
      index: true,
    },
    phaseId: { type: Schema.Types.ObjectId, required: true, index: true },
    phaseNumber: { type: Number, required: true, min: 1 },
    phaseTitle: { type: String, required: true, trim: true },
    paymentSource: {
      type: String,
      enum: ["razorpay", "manual"],
      default: "razorpay",
      index: true,
    },
    razorpayOrderId: { type: String, trim: true, unique: true, sparse: true, index: true },
    razorpayPaymentId: { type: String, trim: true, unique: true, sparse: true, index: true },
    referenceNumber: { type: String, trim: true },
    amountPaise: { type: Number, required: true, min: 100 },
    amountInr: { type: Number, required: true, min: 1 },
    currency: { type: String, default: "INR", uppercase: true },
    method: { type: String, trim: true },
    status: {
      type: String,
      enum: ["created", "pending", "authorized", "captured", "failed", "cancelled", "refunded"],
      default: "created",
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ["unverified", "signature_verified", "api_verified", "admin_recorded", "failed"],
      default: "unverified",
    },
    capturedAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String, maxlength: 500 },
    notes: { type: String, maxlength: 500 },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
    recordedByName: { type: String, trim: true },
  },
  {
    timestamps: true,
    collection: "student_fee_payments",
  }
);

StudentFeePaymentSchema.index({ studentId: 1, createdAt: -1 });
StudentFeePaymentSchema.index({ status: 1, createdAt: -1 });
StudentFeePaymentSchema.index({ feePlanId: 1, phaseId: 1 });

export const StudentFeePayment = mongoose.model<IStudentFeePayment>(
  "StudentFeePayment",
  StudentFeePaymentSchema
);
