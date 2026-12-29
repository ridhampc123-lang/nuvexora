import mongoose, { Schema, Document } from "mongoose";
import { IStoredFileMeta } from "./student-task.model.js";

export type LearningResourceType =
  | "pdf"
  | "document"
  | "presentation"
  | "video"
  | "tutorial_url"
  | "reference"
  | "project_guideline"
  | "practice_assignment";

export interface ILearningResource extends Document {
  title: string;
  description: string;
  type: LearningResourceType;
  courseId?: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  externalUrl: string;
  file?: IStoredFileMeta;
  isPublished: boolean;
  accessScope: "all_students" | "course" | "batch" | "selected_students";
  allowedStudentIds: mongoose.Types.ObjectId[];
  completedByStudentIds: mongoose.Types.ObjectId[];
  uploadedBy: mongoose.Types.ObjectId;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const ResourceFileSchema = new Schema<IStoredFileMeta>(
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

const LearningResourceSchema = new Schema<ILearningResource>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    type: {
      type: String,
      enum: [
        "pdf",
        "document",
        "presentation",
        "video",
        "tutorial_url",
        "reference",
        "project_guideline",
        "practice_assignment",
      ],
      required: true,
    },
    courseId: { type: Schema.Types.ObjectId, ref: "StudentCourse", index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    externalUrl: { type: String, default: "", trim: true },
    file: { type: ResourceFileSchema, default: undefined },
    isPublished: { type: Boolean, default: true, index: true },
    accessScope: {
      type: String,
      enum: ["all_students", "course", "batch", "selected_students"],
      default: "batch",
    },
    allowedStudentIds: [{ type: Schema.Types.ObjectId, ref: "Student" }],
    completedByStudentIds: [{ type: Schema.Types.ObjectId, ref: "Student" }],
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const LearningResource = mongoose.model<ILearningResource>(
  "LearningResource",
  LearningResourceSchema
);
