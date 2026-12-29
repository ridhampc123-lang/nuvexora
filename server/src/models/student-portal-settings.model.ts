import mongoose, { Schema, Document } from "mongoose";

export interface IStudentPortalSettings extends Document {
  key: string;
  timezone: string;
  maxUploadSizeMb: number;
  allowedSubmissionExtensions: string[];
  autoOverdueEnabled: boolean;
  meetingReminderMinutes: number;
  attendanceThresholdPercent: number;
  allowStudentCorrectionRequests: boolean;
  enableEmailNotifications: boolean;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StudentPortalSettingsSchema = new Schema<IStudentPortalSettings>(
  {
    key: { type: String, default: "default", unique: true },
    timezone: { type: String, default: "Asia/Kolkata" },
    maxUploadSizeMb: { type: Number, default: 15, min: 1, max: 50 },
    allowedSubmissionExtensions: {
      type: [String],
      default: [
        ".pdf",
        ".docx",
        ".pptx",
        ".zip",
        ".jpg",
        ".jpeg",
        ".png",
        ".ts",
        ".tsx",
        ".js",
        ".jsx",
        ".py",
        ".java",
        ".cpp",
        ".c",
        ".txt",
        ".md",
      ],
    },
    autoOverdueEnabled: { type: Boolean, default: true },
    meetingReminderMinutes: { type: Number, default: 30, min: 5, max: 1440 },
    attendanceThresholdPercent: { type: Number, default: 75, min: 0, max: 100 },
    allowStudentCorrectionRequests: { type: Boolean, default: true },
    enableEmailNotifications: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const StudentPortalSettings = mongoose.model<IStudentPortalSettings>(
  "StudentPortalSettings",
  StudentPortalSettingsSchema
);
