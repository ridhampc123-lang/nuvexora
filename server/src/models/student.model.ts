import mongoose, { Schema, Document } from "mongoose";

export type StudentStatus =
  | "pending_activation"
  | "active"
  | "inactive"
  | "suspended"
  | "completed";

export interface IStudent extends Document {
  studentId: string;
  userId?: mongoose.Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  collegeName?: string;
  semester?: string;
  fieldOfStudy?: string;
  mode?: "online" | "offline";
  timeSlot?: string;
  avatar?: string;
  courseId?: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  mentorId?: mongoose.Types.ObjectId;
  joiningDate: Date;
  completionDate?: Date;
  status: StudentStatus;
  suspensionReason?: string;
  bio?: string;
  skills: string[];
  address?: string;
  emergencyContact?: string;
  timezone: string;
  createdBy?: mongoose.Types.ObjectId;
  lastActiveAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const StudentSchema = new Schema<IStudent>(
  {
    studentId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: "", trim: true },
    collegeName: { type: String, default: "", trim: true },
    semester: { type: String, default: "", trim: true },
    fieldOfStudy: { type: String, default: "", trim: true },
    mode: { type: String, enum: ["online", "offline"], default: "online" },
    timeSlot: { type: String, default: "", trim: true },
    avatar: { type: String, default: "" },
    courseId: { type: Schema.Types.ObjectId, ref: "StudentCourse", index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    mentorId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    joiningDate: { type: Date, default: Date.now },
    completionDate: { type: Date },
    status: {
      type: String,
      enum: ["pending_activation", "active", "inactive", "suspended", "completed"],
      default: "pending_activation",
      index: true,
    },
    suspensionReason: { type: String, default: "" },
    bio: { type: String, default: "" },
    skills: [{ type: String, trim: true }],
    address: { type: String, default: "" },
    emergencyContact: { type: String, default: "" },
    timezone: { type: String, default: "Asia/Kolkata" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    lastActiveAt: { type: Date },
  },
  { timestamps: true }
);

StudentSchema.index({ batchId: 1, status: 1 });
StudentSchema.index({ mentorId: 1, status: 1 });
StudentSchema.index({ courseId: 1, status: 1 });

export const Student = mongoose.model<IStudent>("Student", StudentSchema);
