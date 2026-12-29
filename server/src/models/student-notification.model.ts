import mongoose, { Schema, Document } from "mongoose";

export type StudentNotificationCategory =
  | "task"
  | "deadline"
  | "feedback"
  | "revision"
  | "approval"
  | "meeting"
  | "attendance"
  | "material"
  | "announcement"
  | "support";

export interface IStudentNotification extends Document {
  studentId?: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  title: string;
  message: string;
  category: StudentNotificationCategory;
  referenceId?: string;
  link: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const StudentNotificationSchema = new Schema<IStudentNotification>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        "task",
        "deadline",
        "feedback",
        "revision",
        "approval",
        "meeting",
        "attendance",
        "material",
        "announcement",
        "support",
      ],
      required: true,
    },
    referenceId: { type: String },
    link: { type: String, default: "/student" },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  { timestamps: true }
);

StudentNotificationSchema.index(
  { userId: 1, category: 1, referenceId: 1 },
  { unique: true, sparse: true }
);
StudentNotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const StudentNotification = mongoose.model<IStudentNotification>(
  "StudentNotification",
  StudentNotificationSchema
);
