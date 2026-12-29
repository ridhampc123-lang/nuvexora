import mongoose, { Schema, Document } from "mongoose";

export interface IStudentInvitation extends Document {
  studentId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  sentBy?: mongoose.Types.ObjectId;
  status: "pending" | "accepted" | "expired" | "revoked";
  createdAt: Date;
  updatedAt: Date;
}

const StudentInvitationSchema = new Schema<IStudentInvitation>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    tokenHash: { type: String, required: true, select: false, index: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date },
    sentBy: { type: Schema.Types.ObjectId, ref: "User" },
    status: {
      type: String,
      enum: ["pending", "accepted", "expired", "revoked"],
      default: "pending",
      index: true,
    },
  },
  { timestamps: true }
);

export const StudentInvitation = mongoose.model<IStudentInvitation>(
  "StudentInvitation",
  StudentInvitationSchema
);
