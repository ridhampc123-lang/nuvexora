import mongoose, { Schema, Document } from "mongoose";
import { IStoredFileMeta } from "./student-task.model.js";

export interface IStudentTicketMessage extends Document {
  ticketId: mongoose.Types.ObjectId;
  senderUserId: mongoose.Types.ObjectId;
  senderName: string;
  senderRole: string;
  message: string;
  attachments: IStoredFileMeta[];
  createdAt: Date;
  updatedAt: Date;
}

const MsgAttachmentSchema = new Schema<IStoredFileMeta>(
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

const StudentTicketMessageSchema = new Schema<IStudentTicketMessage>(
  {
    ticketId: { type: Schema.Types.ObjectId, ref: "StudentSupportTicket", required: true, index: true },
    senderUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    senderName: { type: String, required: true },
    senderRole: { type: String, required: true },
    message: { type: String, required: true, trim: true },
    attachments: [MsgAttachmentSchema],
  },
  { timestamps: true }
);

export const StudentTicketMessage = mongoose.model<IStudentTicketMessage>(
  "StudentTicketMessage",
  StudentTicketMessageSchema
);
