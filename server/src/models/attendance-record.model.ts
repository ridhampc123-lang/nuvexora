import mongoose, { Schema, Document } from "mongoose";

export type StudentAttendanceStatus = "Present" | "Absent" | "Late" | "Excused";

export interface IAttendanceChangeHistory {
  previousStatus?: StudentAttendanceStatus;
  newStatus: StudentAttendanceStatus;
  reason?: string;
  changedBy: mongoose.Types.ObjectId;
  changedByName: string;
  changedAt: Date;
}

export interface IAttendanceRecord extends Document {
  sessionId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  batchId: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD
  status: StudentAttendanceStatus;
  remarks?: string;
  markedBy: mongoose.Types.ObjectId;
  markedAt: Date;
  checkedInViaCode: boolean;
  history: IAttendanceChangeHistory[];
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceRecordSchema = new Schema<IAttendanceRecord>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "AttendanceSession", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "StudentBatch", required: true, index: true },
    date: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ["Present", "Absent", "Late", "Excused"],
      required: true,
    },
    remarks: { type: String, default: "", trim: true },
    markedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    markedAt: { type: Date, default: Date.now },
    checkedInViaCode: { type: Boolean, default: false },
    history: [
      {
        previousStatus: { type: String, enum: ["Present", "Absent", "Late", "Excused"] },
        newStatus: { type: String, enum: ["Present", "Absent", "Late", "Excused"], required: true },
        reason: { type: String, default: "" },
        changedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        changedByName: { type: String, required: true },
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

AttendanceRecordSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });
AttendanceRecordSchema.index({ studentId: 1, date: -1 });

export const AttendanceRecord = mongoose.model<IAttendanceRecord>(
  "AttendanceRecord",
  AttendanceRecordSchema
);
