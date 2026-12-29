import mongoose, { Schema, Document } from "mongoose";

export interface ITaskFeedback extends Document {
  assignmentId: mongoose.Types.ObjectId;
  submissionId?: mongoose.Types.ObjectId;
  taskId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  reviewerId: mongoose.Types.ObjectId;
  reviewerName: string;
  marks?: number;
  maxMarks: number;
  remarks: string;
  improvementSuggestions?: string;
  action: "reviewed" | "revision_requested" | "approved";
  createdAt: Date;
  updatedAt: Date;
}

const TaskFeedbackSchema = new Schema<ITaskFeedback>(
  {
    assignmentId: { type: Schema.Types.ObjectId, ref: "TaskAssignment", required: true, index: true },
    submissionId: { type: Schema.Types.ObjectId, ref: "TaskSubmission" },
    taskId: { type: Schema.Types.ObjectId, ref: "StudentTask", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    reviewerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reviewerName: { type: String, required: true },
    marks: { type: Number, min: 0 },
    maxMarks: { type: Number, default: 100 },
    remarks: { type: String, required: true, trim: true },
    improvementSuggestions: { type: String, default: "", trim: true },
    action: {
      type: String,
      enum: ["reviewed", "revision_requested", "approved"],
      required: true,
    },
  },
  { timestamps: true }
);

export const TaskFeedback = mongoose.model<ITaskFeedback>("TaskFeedback", TaskFeedbackSchema);
