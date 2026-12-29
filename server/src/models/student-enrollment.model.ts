import mongoose, { Schema, Document } from "mongoose";

export interface IStudentEnrollment extends Document {
  studentId: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  enrolledAt: Date;
  completedAt?: Date;
  status: "active" | "completed" | "dropped";
  completedMilestones: string[];
  createdAt: Date;
  updatedAt: Date;
}

const StudentEnrollmentSchema = new Schema<IStudentEnrollment>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "StudentCourse", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    enrolledAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
    status: {
      type: String,
      enum: ["active", "completed", "dropped"],
      default: "active",
      index: true,
    },
    completedMilestones: [{ type: String }],
  },
  { timestamps: true }
);

StudentEnrollmentSchema.index({ studentId: 1, courseId: 1 }, { unique: true });

export const StudentEnrollment = mongoose.model<IStudentEnrollment>(
  "StudentEnrollment",
  StudentEnrollmentSchema
);
