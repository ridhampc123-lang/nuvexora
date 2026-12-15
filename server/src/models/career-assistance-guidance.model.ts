import mongoose, { Schema, Document } from "mongoose";

export interface IGuidanceResourceShared {
  _id?: mongoose.Types.ObjectId;
  title: string;
  url?: string;
  category: string;
  notes?: string;
  sharedBy: {
    userId?: mongoose.Types.ObjectId;
    name: string;
  };
  sharedAt: Date;
}

export interface IGuidanceSessionRecord {
  _id?: mongoose.Types.ObjectId;
  sessionDate: Date;
  mode: "video_call" | "phone_call" | "whatsapp" | "email_review";
  summary: string;
  outcome: string;
  nextFollowUpDate?: Date | null;
  recordedBy: {
    userId?: mongoose.Types.ObjectId;
    name: string;
  };
  recordedAt: Date;
}

export interface ICareerAssistanceGuidance extends Document {
  registrationId: mongoose.Types.ObjectId;
  candidateProblem: string;
  assessment: string;
  identifiedProblems: string[];
  identifiedWeaknesses: string[];
  recommendations: string[];
  guidancePlan: string;
  guidanceNotes: string;
  resourcesShared: IGuidanceResourceShared[];
  sessionHistory: IGuidanceSessionRecord[];
  progress: number;
  completionStatus: "not_started" | "in_progress" | "completed";
  updatedBy?: mongoose.Types.ObjectId | null;
  updatedAt: Date;
  createdAt: Date;
}

const CareerAssistanceGuidanceSchema = new Schema<ICareerAssistanceGuidance>(
  {
    registrationId: {
      type: Schema.Types.ObjectId,
      ref: "CareerAssistanceRegistration",
      required: true,
      unique: true,
      index: true,
    },
    candidateProblem: { type: String, trim: true, maxlength: 4000, default: "" },
    assessment: { type: String, trim: true, maxlength: 5000, default: "" },
    identifiedProblems: [{ type: String, trim: true, maxlength: 300 }],
    identifiedWeaknesses: [{ type: String, trim: true, maxlength: 300 }],
    recommendations: [{ type: String, trim: true, maxlength: 500 }],
    guidancePlan: { type: String, trim: true, maxlength: 5000, default: "" },
    guidanceNotes: { type: String, trim: true, maxlength: 5000, default: "" },
    resourcesShared: [
      {
        title: { type: String, required: true, trim: true, maxlength: 200 },
        url: { type: String, trim: true, maxlength: 500, default: "" },
        category: { type: String, trim: true, maxlength: 80, default: "Guide" },
        notes: { type: String, trim: true, maxlength: 1000, default: "" },
        sharedBy: {
          userId: { type: Schema.Types.ObjectId, ref: "User" },
          name: { type: String, required: true },
        },
        sharedAt: { type: Date, default: Date.now },
      },
    ],
    sessionHistory: [
      {
        sessionDate: { type: Date, required: true },
        mode: {
          type: String,
          enum: ["video_call", "phone_call", "whatsapp", "email_review"],
          default: "video_call",
        },
        summary: { type: String, required: true, maxlength: 2000 },
        outcome: { type: String, required: true, maxlength: 1500 },
        nextFollowUpDate: { type: Date, default: null },
        recordedBy: {
          userId: { type: Schema.Types.ObjectId, ref: "User" },
          name: { type: String, required: true },
        },
        recordedAt: { type: Date, default: Date.now },
      },
    ],
    progress: { type: Number, min: 0, max: 100, default: 0 },
    completionStatus: {
      type: String,
      enum: ["not_started", "in_progress", "completed"],
      default: "not_started",
      index: true,
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export const CareerAssistanceGuidance = mongoose.model<ICareerAssistanceGuidance>(
  "CareerAssistanceGuidance",
  CareerAssistanceGuidanceSchema
);
