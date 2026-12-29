import mongoose, { Schema, Document } from "mongoose";

export interface IStoredFileMeta {
  fileId: string;
  originalName: string;
  storedName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  sha256?: string;
  uploadedAt: Date;
}

export interface IStudentTask extends Document {
  title: string;
  description: string;
  instructions: string;
  courseId?: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  assignedStudentIds: mongoose.Types.ObjectId[];
  assignToWholeBatch: boolean;
  deadline: Date;
  priority: "low" | "medium" | "high" | "urgent";
  maxMarks: number;
  evaluationCriteria: string;
  submissionRequirements: string;
  allowedFileTypes: string[];
  referenceDocuments: IStoredFileMeta[];
  isArchived: boolean;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StoredFileMetaSchema = new Schema<IStoredFileMeta>(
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

const StudentTaskSchema = new Schema<IStudentTask>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    instructions: { type: String, default: "", trim: true },
    courseId: { type: Schema.Types.ObjectId, ref: "StudentCourse", index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    assignedStudentIds: [{ type: Schema.Types.ObjectId, ref: "Student" }],
    assignToWholeBatch: { type: Boolean, default: false },
    deadline: { type: Date, required: true, index: true },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    maxMarks: { type: Number, default: 100, min: 1 },
    evaluationCriteria: { type: String, default: "" },
    submissionRequirements: { type: String, default: "" },
    allowedFileTypes: {
      type: [String],
      default: [".pdf", ".docx", ".pptx", ".zip", ".jpg", ".jpeg", ".png", ".ts", ".tsx", ".js", ".py", ".java", ".cpp", ".txt", ".md"],
    },
    referenceDocuments: [StoredFileMetaSchema],
    isArchived: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const StudentTask = mongoose.model<IStudentTask>("StudentTask", StudentTaskSchema);
