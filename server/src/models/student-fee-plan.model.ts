import mongoose, { Schema, Document } from "mongoose";

export type StudentFeePhaseStatus = "pending" | "partially_paid" | "paid" | "waived";
export type StudentFeePlanStatus = "unassigned" | "pending" | "partially_paid" | "paid" | "overpaid";

export interface IStudentFeePhase {
  _id: mongoose.Types.ObjectId;
  phaseNumber: number;
  title: string;
  description?: string;
  amountPaise: number;
  amountInr: number;
  paidAmountPaise: number;
  paidAmountInr: number;
  dueDate?: Date;
  status: StudentFeePhaseStatus;
  paidAt?: Date;
  lastPaymentId?: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IStudentFeePlan extends Document {
  studentId: mongoose.Types.ObjectId;
  currency: string;
  totalAmountPaise: number;
  totalAmountInr: number;
  paidAmountPaise: number;
  paidAmountInr: number;
  pendingAmountPaise: number;
  pendingAmountInr: number;
  status: StudentFeePlanStatus;
  notes?: string;
  phases: IStudentFeePhase[];
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StudentFeePhaseSchema = new Schema<IStudentFeePhase>(
  {
    phaseNumber: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    amountPaise: { type: Number, required: true, min: 0 },
    amountInr: { type: Number, required: true, min: 0 },
    paidAmountPaise: { type: Number, default: 0, min: 0 },
    paidAmountInr: { type: Number, default: 0, min: 0 },
    dueDate: { type: Date },
    status: {
      type: String,
      enum: ["pending", "partially_paid", "paid", "waived"],
      default: "pending",
    },
    paidAt: { type: Date },
    lastPaymentId: { type: Schema.Types.ObjectId, ref: "StudentFeePayment" },
  },
  { timestamps: true }
);

const StudentFeePlanSchema = new Schema<IStudentFeePlan>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      unique: true,
      index: true,
    },
    currency: { type: String, default: "INR", uppercase: true, trim: true },
    totalAmountPaise: { type: Number, default: 0, min: 0 },
    totalAmountInr: { type: Number, default: 0, min: 0 },
    paidAmountPaise: { type: Number, default: 0, min: 0 },
    paidAmountInr: { type: Number, default: 0, min: 0 },
    pendingAmountPaise: { type: Number, default: 0, min: 0 },
    pendingAmountInr: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["unassigned", "pending", "partially_paid", "paid", "overpaid"],
      default: "unassigned",
      index: true,
    },
    notes: { type: String, default: "", trim: true, maxlength: 1000 },
    phases: { type: [StudentFeePhaseSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    collection: "student_fee_plans",
  }
);

export const StudentFeePlan = mongoose.model<IStudentFeePlan>(
  "StudentFeePlan",
  StudentFeePlanSchema
);
