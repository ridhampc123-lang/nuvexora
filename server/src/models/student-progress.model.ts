import mongoose, { Schema, Document } from "mongoose";

export interface IStudentProgressHistoryItem {
  progressPercent: number;
  remarks: string;
  improvementSuggestions?: string;
  rating?: number;
  evaluatedBy: mongoose.Types.ObjectId;
  evaluatedByName: string;
  evaluatedAt: Date;
}

export interface IStudentProgress extends Document {
  studentId: mongoose.Types.ObjectId;
  courseId?: mongoose.Types.ObjectId;
  overallProgressPercent: number;
  performanceRemarks: string;
  improvementSuggestions: string;
  rating?: number;
  evaluatedBy?: mongoose.Types.ObjectId;
  history: IStudentProgressHistoryItem[];
  createdAt: Date;
  updatedAt: Date;
}

const StudentProgressSchema = new Schema<IStudentProgress>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, unique: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "StudentCourse" },
    overallProgressPercent: { type: Number, default: 0, min: 0, max: 100 },
    performanceRemarks: { type: String, default: "" },
    improvementSuggestions: { type: String, default: "" },
    rating: { type: Number, min: 1, max: 5 },
    evaluatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    history: [
      {
        progressPercent: { type: Number, required: true },
        remarks: { type: String, default: "" },
        improvementSuggestions: { type: String, default: "" },
        rating: { type: Number },
        evaluatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        evaluatedByName: { type: String, required: true },
        evaluatedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const StudentProgress = mongoose.model<IStudentProgress>(
  "StudentProgress",
  StudentProgressSchema
);
