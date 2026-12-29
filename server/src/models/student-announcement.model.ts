import mongoose, { Schema, Document } from "mongoose";

export interface IStudentAnnouncement extends Document {
  title: string;
  content: string;
  priority: "normal" | "important" | "urgent";
  targetScope: "all_active" | "batch" | "selected_students" | "individual";
  batchId?: mongoose.Types.ObjectId;
  targetStudentIds: mongoose.Types.ObjectId[];
  publishedBy: mongoose.Types.ObjectId;
  publishedByName: string;
  isPinned: boolean;
  sendEmail: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const StudentAnnouncementSchema = new Schema<IStudentAnnouncement>(
  {
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true },
    priority: {
      type: String,
      enum: ["normal", "important", "urgent"],
      default: "normal",
    },
    targetScope: {
      type: String,
      enum: ["all_active", "batch", "selected_students", "individual"],
      default: "all_active",
      index: true,
    },
    batchId: { type: Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    targetStudentIds: [{ type: Schema.Types.ObjectId, ref: "Student" }],
    publishedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    publishedByName: { type: String, required: true },
    isPinned: { type: Boolean, default: false },
    sendEmail: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const StudentAnnouncement = mongoose.model<IStudentAnnouncement>(
  "StudentAnnouncement",
  StudentAnnouncementSchema
);
