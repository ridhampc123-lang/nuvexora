import mongoose, { Schema, Document } from "mongoose";

export interface IAttendanceCorrectionRequest extends Document {
  attendanceRecordId?: mongoose.Types.ObjectId;
  sessionId?: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  date: string;
  currentStatus: string;
  requestedStatus: "Present" | "Late" | "Excused";
  reason: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: mongoose.Types.ObjectId;
  reviewNote?: string;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceCorrectionRequestSchema = new Schema<IAttendanceCorrectionRequest>(
  {
    attendanceRecordId: { type: Schema.Types.ObjectId, ref: "AttendanceRecord" },
    sessionId: { type: Schema.Types.ObjectId, ref: "AttendanceSession" },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    date: { type: String, required: true },
    currentStatus: { type: String, required: true },
    requestedStatus: {
      type: String,
      enum: ["Present", "Late", "Excused"],
      required: true,
    },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewNote: { type: String, default: "" },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

export const AttendanceCorrectionRequest = mongoose.model<IAttendanceCorrectionRequest>(
  "AttendanceCorrectionRequest",
  AttendanceCorrectionRequestSchema
);
