import mongoose, { Schema, Document } from "mongoose";

export interface ICourseMilestone {
  key: string;
  title: string;
  description?: string;
  order: number;
  weight: number;
}

export interface IStudentCourse extends Document {
  code: string;
  title: string;
  description: string;
  durationWeeks: number;
  milestones: ICourseMilestone[];
  isActive: boolean;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StudentCourseSchema = new Schema<IStudentCourse>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    durationWeeks: { type: Number, default: 12, min: 1 },
    milestones: [
      {
        key: { type: String, required: true, trim: true },
        title: { type: String, required: true, trim: true },
        description: { type: String, default: "" },
        order: { type: Number, default: 1 },
        weight: { type: Number, default: 1, min: 0 },
      },
    ],
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const StudentCourse = mongoose.model<IStudentCourse>("StudentCourse", StudentCourseSchema);
