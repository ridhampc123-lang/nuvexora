import mongoose, { Schema, Document } from "mongoose";

export interface IAttendanceSession extends Document {
  batchId: mongoose.Types.ObjectId;
  courseId?: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD in batch/portal timezone
  sessionDate: Date;
  title: string;
  scheduledStartTime?: string;
  scheduledEndTime?: string;
  meetingId?: mongoose.Types.ObjectId;
  checkInCodeHash?: string;
  checkInCodeExpiresAt?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSessionSchema = new Schema<IAttendanceSession>(
  {
    batchId: { type: Schema.Types.ObjectId, ref: "StudentBatch", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "StudentCourse" },
    date: { type: String, required: true, index: true },
    sessionDate: { type: Date, required: true },
    title: { type: String, required: true, trim: true, default: "Regular Session" },
    scheduledStartTime: { type: String, default: "" },
    scheduledEndTime: { type: String, default: "" },
    meetingId: { type: Schema.Types.ObjectId, ref: "OnlineMeeting" },
    checkInCodeHash: { type: String, select: false },
    checkInCodeExpiresAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

AttendanceSessionSchema.index({ batchId: 1, date: 1, title: 1 }, { unique: true });

export const AttendanceSession = mongoose.model<IAttendanceSession>(
  "AttendanceSession",
  AttendanceSessionSchema
);
