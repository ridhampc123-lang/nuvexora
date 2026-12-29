import mongoose, { Schema, Document } from "mongoose";

export type StudentTaskStatus =
  | "Assigned"
  | "In Progress"
  | "Submitted"
  | "Under Review"
  | "Revision Required"
  | "Resubmitted"
  | "Approved"
  | "Overdue";

export interface ITaskAssignment extends Document {
  taskId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  status: StudentTaskStatus;
  currentSubmissionId?: mongoose.Types.ObjectId;
  latestMarks?: number;
  latestFeedback?: string;
  evaluatedBy?: mongoose.Types.ObjectId;
  evaluatedAt?: Date;
  dueDate: Date;
  submittedAt?: Date;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TaskAssignmentSchema = new Schema<ITaskAssignment>(
  {
    taskId: { type: Schema.Types.ObjectId, ref: "StudentTask", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    status: {
      type: String,
      enum: [
        "Assigned",
        "In Progress",
        "Submitted",
        "Under Review",
        "Revision Required",
        "Resubmitted",
        "Approved",
        "Overdue",
      ],
      default: "Assigned",
      index: true,
    },
    currentSubmissionId: { type: Schema.Types.ObjectId, ref: "TaskSubmission" },
    latestMarks: { type: Number, min: 0 },
    latestFeedback: { type: String, default: "" },
    evaluatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    evaluatedAt: { type: Date },
    dueDate: { type: Date, required: true, index: true },
    submittedAt: { type: Date },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

TaskAssignmentSchema.index({ taskId: 1, studentId: 1 }, { unique: true });
TaskAssignmentSchema.index({ studentId: 1, status: 1 });

export const TaskAssignment = mongoose.model<ITaskAssignment>("TaskAssignment", TaskAssignmentSchema);
