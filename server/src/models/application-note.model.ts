import mongoose, { Schema, Document } from "mongoose";

export interface IApplicationNote extends Document {
  applicationId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  adminId: mongoose.Types.ObjectId;
  adminName: string;
  note: string;
  createdAt: Date;
  updatedAt: Date;
}

const ApplicationNoteSchema = new Schema<IApplicationNote>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "JobApplication",
      required: true,
      index: true,
    },
    jobId: {
      type: Schema.Types.ObjectId,
      ref: "Career",
      required: true,
      index: true,
    },
    adminId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    adminName: {
      type: String,
      required: true,
      trim: true,
    },
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000,
    },
  },
  { timestamps: true }
);

ApplicationNoteSchema.index({ applicationId: 1, createdAt: -1 });

export const ApplicationNote = mongoose.model<IApplicationNote>(
  "ApplicationNote",
  ApplicationNoteSchema
);
