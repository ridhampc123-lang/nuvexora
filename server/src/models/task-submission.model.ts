import mongoose, { Schema, Document } from "mongoose";
import { IStoredFileMeta } from "./student-task.model.js";

export interface ITaskSubmission extends Document {
  assignmentId: mongoose.Types.ObjectId;
  taskId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  version: number;
  comments: string;
  files: IStoredFileMeta[];
  submittedAt: Date;
  statusAtSubmission: "Submitted" | "Resubmitted";
  createdAt: Date;
  updatedAt: Date;
}

const SubmissionFileSchema = new Schema<IStoredFileMeta>(
  {
    fileId: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    relativePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const TaskSubmissionSchema = new Schema<ITaskSubmission>(
  {
    assignmentId: { type: Schema.Types.ObjectId, ref: "TaskAssignment", required: true, index: true },
    taskId: { type: Schema.Types.ObjectId, ref: "StudentTask", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    version: { type: Number, required: true, min: 1 },
    comments: { type: String, default: "", trim: true },
    files: [SubmissionFileSchema],
    submittedAt: { type: Date, default: Date.now },
    statusAtSubmission: {
      type: String,
      enum: ["Submitted", "Resubmitted"],
      default: "Submitted",
    },
  },
  { timestamps: true }
);

TaskSubmissionSchema.index({ assignmentId: 1, version: -1 });

export const TaskSubmission = mongoose.model<ITaskSubmission>("TaskSubmission", TaskSubmissionSchema);
