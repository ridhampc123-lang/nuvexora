import mongoose, { Schema, Document } from "mongoose";
import { IStoredFileMeta } from "./student-task.model.js";

export type StudentTicketStatus =
  | "Open"
  | "In Progress"
  | "Waiting for Student"
  | "Resolved"
  | "Closed";

export interface IStudentSupportTicket extends Document {
  ticketNumber: string;
  studentId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subject: string;
  category: "Academic" | "Technical" | "Attendance" | "Assignments" | "Certificates" | "Account" | "Other";
  description: string;
  priority: "low" | "medium" | "high" | "urgent";
  status: StudentTicketStatus;
  assignedTo?: mongoose.Types.ObjectId;
  attachments: IStoredFileMeta[];
  lastReplyAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TicketAttachmentSchema = new Schema<IStoredFileMeta>(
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

const StudentSupportTicketSchema = new Schema<IStudentSupportTicket>(
  {
    ticketNumber: { type: String, required: true, unique: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subject: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["Academic", "Technical", "Attendance", "Assignments", "Certificates", "Account", "Other"],
      default: "Academic",
    },
    description: { type: String, required: true, trim: true },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["Open", "In Progress", "Waiting for Student", "Resolved", "Closed"],
      default: "Open",
      index: true,
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
    attachments: [TicketAttachmentSchema],
    lastReplyAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const StudentSupportTicket = mongoose.model<IStudentSupportTicket>(
  "StudentSupportTicket",
  StudentSupportTicketSchema
);
