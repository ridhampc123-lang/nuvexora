import mongoose, { Schema, Document } from "mongoose";
import {
  APPLICATION_STATUSES,
  ApplicationStatus,
  PROFILE_SECTIONS,
  ProfileSection,
} from "../constants/recruitment.constants.js";

export interface IApplicationAnswer {
  fieldId: string;
  standardKey?: string;
  label: string;
  type: string;
  section: ProfileSection;
  value: any;
}

export interface IApplicationAttachment {
  fileId: string;
  fieldId: string;
  fieldLabel: string;
  originalName: string;
  storedName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  isResume: boolean;
  uploadedAt: Date;
}

export interface IJobApplication extends Document {
  applicationReference: string;
  jobId: mongoose.Types.ObjectId;
  formVersion: number;
  candidateInformation: {
    fullName: string;
    email: string;
    phone?: string;
    location?: string;
    qualification?: string;
    experience?: string;
  };
  answers: IApplicationAnswer[];
  attachments: IApplicationAttachment[];
  resumeFile?: {
    fileId: string;
    originalName: string;
    storedName: string;
    relativePath: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
  status: ApplicationStatus;
  submittedAt: Date;
  updatedBy?: mongoose.Types.ObjectId;
  submissionMeta?: {
    ipAddress?: string;
    userAgent?: string;
    source?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ApplicationAnswerSchema = new Schema<IApplicationAnswer>(
  {
    fieldId: { type: String, required: true },
    standardKey: { type: String },
    label: { type: String, required: true },
    type: { type: String, required: true },
    section: { type: String, enum: [...PROFILE_SECTIONS], default: "job_specific" },
    value: { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const ApplicationAttachmentSchema = new Schema<IApplicationAttachment>(
  {
    fileId: { type: String, required: true },
    fieldId: { type: String, required: true },
    fieldLabel: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    relativePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    isResume: { type: Boolean, default: false },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const JobApplicationSchema = new Schema<IJobApplication>(
  {
    applicationReference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    jobId: {
      type: Schema.Types.ObjectId,
      ref: "Career",
      required: true,
      index: true,
    },
    formVersion: {
      type: Number,
      required: true,
      default: 1,
    },
    candidateInformation: {
      fullName: { type: String, trim: true, default: "Candidate" },
      email: { type: String, trim: true, lowercase: true, default: "" },
      phone: { type: String, trim: true, default: "" },
      location: { type: String, trim: true, default: "" },
      qualification: { type: String, trim: true, default: "" },
      experience: { type: String, trim: true, default: "" },
    },
    answers: { type: [ApplicationAnswerSchema], default: [] },
    attachments: { type: [ApplicationAttachmentSchema], default: [] },
    resumeFile: {
      type: new Schema(
        {
          fileId: { type: String, required: true },
          originalName: { type: String, required: true },
          storedName: { type: String, required: true },
          relativePath: { type: String, required: true },
          mimeType: { type: String, required: true },
          sizeBytes: { type: Number, required: true },
        },
        { _id: false }
      ),
      default: null,
    },
    status: {
      type: String,
      enum: [...APPLICATION_STATUSES],
      default: "New",
      index: true,
    },
    submittedAt: { type: Date, default: Date.now, index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    submissionMeta: {
      ipAddress: { type: String },
      userAgent: { type: String },
      source: { type: String },
    },
  },
  { timestamps: true }
);

JobApplicationSchema.index({ jobId: 1, submittedAt: -1 });
JobApplicationSchema.index({ jobId: 1, status: 1 });
JobApplicationSchema.index({ jobId: 1, "candidateInformation.email": 1 });

export const JobApplication = mongoose.model<IJobApplication>(
  "JobApplication",
  JobApplicationSchema
);
