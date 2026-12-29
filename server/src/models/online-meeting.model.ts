import mongoose, { Schema, Document } from "mongoose";
import { IStoredFileMeta } from "./student-task.model.js";

export type MeetingPlatform = "Google Meet" | "Zoom" | "Microsoft Teams" | "Other";

export interface IOnlineMeeting extends Document {
  title: string;
  description: string;
  agenda: string;
  platform: MeetingPlatform;
  meetingUrl: string;
  startTime: Date;
  endTime: Date;
  timezone: string;
  courseId?: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  assignedStudentIds: mongoose.Types.ObjectId[];
  hostId: mongoose.Types.ObjectId;
  hostName: string;
  status: "scheduled" | "rescheduled" | "completed" | "cancelled";
  notes: string;
  recordingUrl: string;
  attachments: IStoredFileMeta[];
  reminderSentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AttachmentSchema = new Schema<IStoredFileMeta>(
  {
    fileId: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    relativePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const OnlineMeetingSchema = new Schema<IOnlineMeeting>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    agenda: { type: String, default: "", trim: true },
    platform: {
      type: String,
      enum: ["Google Meet", "Zoom", "Microsoft Teams", "Other"],
      default: "Google Meet",
    },
    meetingUrl: { type: String, required: true, trim: true },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true },
    timezone: { type: String, default: "Asia/Kolkata" },
    courseId: { type: Schema.Types.ObjectId, ref: "StudentCourse", index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    assignedStudentIds: [{ type: Schema.Types.ObjectId, ref: "Student" }],
    hostId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    hostName: { type: String, required: true },
    status: {
      type: String,
      enum: ["scheduled", "rescheduled", "completed", "cancelled"],
      default: "scheduled",
      index: true,
    },
    notes: { type: String, default: "" },
    recordingUrl: { type: String, default: "" },
    attachments: [AttachmentSchema],
    reminderSentAt: { type: Date },
  },
  { timestamps: true }
);

export const OnlineMeeting = mongoose.model<IOnlineMeeting>("OnlineMeeting", OnlineMeetingSchema);
