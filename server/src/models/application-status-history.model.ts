import mongoose, { Schema, Document } from "mongoose";
import { APPLICATION_STATUSES, ApplicationStatus } from "../constants/recruitment.constants.js";

export interface IApplicationStatusHistory extends Document {
  applicationId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  previousStatus: ApplicationStatus | null;
  newStatus: ApplicationStatus;
  changedBy?: mongoose.Types.ObjectId | null;
  changedByName: string;
  reason?: string;
  timestamp: Date;
}

const ApplicationStatusHistorySchema = new Schema<IApplicationStatusHistory>(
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
    previousStatus: {
      type: String,
      enum: [...APPLICATION_STATUSES, null],
      default: null,
    },
    newStatus: {
      type: String,
      enum: [...APPLICATION_STATUSES],
      required: true,
    },
    changedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    changedByName: { type: String, required: true, default: "System" },
    reason: { type: String, trim: true, maxlength: 500, default: "" },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

ApplicationStatusHistorySchema.index({ applicationId: 1, timestamp: -1 });

export const ApplicationStatusHistory = mongoose.model<IApplicationStatusHistory>(
  "ApplicationStatusHistory",
  ApplicationStatusHistorySchema
);
