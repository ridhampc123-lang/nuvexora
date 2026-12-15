import mongoose, { Schema, Document } from "mongoose";
import {
  CAREER_STATUS_OPTIONS,
  GUIDANCE_WORKFLOW_STATUSES,
  LEAD_FOLLOW_UP_STATUSES,
  PAYMENT_STATUSES,
  SUBMISSION_STATUSES,
  type CareerAssistancePaymentStatus,
  type CareerStatusOption,
  type GuidanceWorkflowStatus,
  type LeadFollowUpStatus,
  type SubmissionStatus,
} from "../constants/career-assistance.constants.js";

export interface IResumeFileReference {
  fileId: string;
  originalName: string;
  storedName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

export interface IConsentRecords {
  privacyPolicyAccepted: boolean;
  termsAccepted: boolean;
  programTermsAccepted: boolean;
  refundPolicyAccepted: boolean;
  contactConsentAccepted: boolean;
  consentedAt?: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface IContactAttemptRecord {
  _id?: mongoose.Types.ObjectId;
  channel: "whatsapp" | "email" | "phone" | "meeting";
  summary: string;
  outcome?: string;
  nextFollowUpDate?: Date | null;
  contactedBy: {
    userId?: mongoose.Types.ObjectId;
    name: string;
    email?: string;
  };
  contactedAt: Date;
}

export interface IInternalNoteRecord {
  _id?: mongoose.Types.ObjectId;
  note: string;
  authorId: mongoose.Types.ObjectId;
  authorName: string;
  authorRole: string;
  createdAt: Date;
}

export interface IRefundRequestRecord {
  status: "none" | "requested" | "approved" | "processing" | "refunded" | "rejected";
  reason?: string;
  requestedAt?: Date;
  reviewedAt?: Date;
  reviewedBy?: mongoose.Types.ObjectId;
  adminRemarks?: string;
}

export interface ICareerAssistanceRegistration extends Document {
  registrationReference: string;
  publicAccessTokenHash: string;
  fullName: string;
  email: string;
  phone: string;
  whatsapp?: string;
  city: string;
  state: string;
  education: {
    highestQualification: string;
    collegeUniversity?: string;
    passingYear?: string;
    currentEducationStatus?: string;
    additionalCertifications?: string;
  };
  qualification: string;
  passingYear?: string;
  careerStatus: CareerStatusOption;
  desiredRole: string;
  preferredIndustry?: string;
  experience?: string;
  currentEmploymentStatus?: string;
  technicalSkills: string[];
  programmingLanguages: string[];
  frameworksTechnologies: string[];
  nonTechnicalSkills: string[];
  relevantTools: string[];
  careerChallenges: string[];
  careerProblemDescription: string;
  expectedGuidance?: string;
  dynamicAnswers?: Record<string, any>;
  resumeFileReference?: IResumeFileReference | null;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  consentRecords: IConsentRecords;
  submissionStatus: SubmissionStatus;
  paymentStatus: CareerAssistancePaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  verifiedAt?: Date;
  confirmationEmailSentAt?: Date;
  duplicatePaymentFlag: boolean;
  assignedEmployeeId?: mongoose.Types.ObjectId | null;
  assignedUserId?: mongoose.Types.ObjectId | null;
  assignedAt?: Date;
  currentWorkflowStatus: GuidanceWorkflowStatus;
  lastCompletedStep: number;
  lastStepTitle: string;
  isPartialDraft: boolean;
  leadFollowUpStatus: LeadFollowUpStatus;
  contactHistory: IContactAttemptRecord[];
  internalNotes: IInternalNoteRecord[];
  refundRequest: IRefundRequestRecord;
  dataDeletionRequestedAt?: Date;
  dataDeletionReason?: string;
  isAnonymized: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CareerAssistanceRegistrationSchema = new Schema<ICareerAssistanceRegistration>(
  {
    registrationReference: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    publicAccessTokenHash: {
      type: String,
      required: true,
      select: false,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, required: true, lowercase: true, trim: true, index: true, maxlength: 180 },
    phone: { type: String, required: true, trim: true, index: true, maxlength: 20 },
    whatsapp: { type: String, trim: true, maxlength: 20, default: "" },
    city: { type: String, trim: true, maxlength: 100, default: "" },
    state: { type: String, trim: true, maxlength: 100, default: "" },
    education: {
      highestQualification: { type: String, trim: true, maxlength: 150, default: "" },
      collegeUniversity: { type: String, trim: true, maxlength: 200, default: "" },
      passingYear: { type: String, trim: true, maxlength: 20, default: "" },
      currentEducationStatus: { type: String, trim: true, maxlength: 100, default: "" },
      additionalCertifications: { type: String, trim: true, maxlength: 500, default: "" },
    },
    qualification: { type: String, trim: true, maxlength: 150, default: "" },
    passingYear: { type: String, trim: true, maxlength: 20, default: "" },
    careerStatus: {
      type: String,
      enum: CAREER_STATUS_OPTIONS,
      default: "Fresher",
      index: true,
    },
    desiredRole: { type: String, trim: true, maxlength: 150, default: "" },
    preferredIndustry: { type: String, trim: true, maxlength: 150, default: "" },
    experience: { type: String, trim: true, maxlength: 100, default: "" },
    currentEmploymentStatus: { type: String, trim: true, maxlength: 120, default: "" },
    technicalSkills: [{ type: String, trim: true, maxlength: 80 }],
    programmingLanguages: [{ type: String, trim: true, maxlength: 80 }],
    frameworksTechnologies: [{ type: String, trim: true, maxlength: 80 }],
    nonTechnicalSkills: [{ type: String, trim: true, maxlength: 80 }],
    relevantTools: [{ type: String, trim: true, maxlength: 80 }],
    careerChallenges: [{ type: String, trim: true, maxlength: 200 }],
    careerProblemDescription: { type: String, trim: true, maxlength: 4000, default: "" },
    expectedGuidance: { type: String, trim: true, maxlength: 2500, default: "" },
    dynamicAnswers: { type: Schema.Types.Mixed, default: {} },
    resumeFileReference: {
      fileId: { type: String },
      originalName: { type: String },
      storedName: { type: String },
      relativePath: { type: String },
      mimeType: { type: String },
      sizeBytes: { type: Number },
      uploadedAt: { type: Date },
    },
    linkedinUrl: { type: String, trim: true, maxlength: 400, default: "" },
    githubUrl: { type: String, trim: true, maxlength: 400, default: "" },
    portfolioUrl: { type: String, trim: true, maxlength: 400, default: "" },
    consentRecords: {
      privacyPolicyAccepted: { type: Boolean, default: false },
      termsAccepted: { type: Boolean, default: false },
      programTermsAccepted: { type: Boolean, default: false },
      refundPolicyAccepted: { type: Boolean, default: false },
      contactConsentAccepted: { type: Boolean, default: false },
      consentedAt: { type: Date },
      ipAddress: { type: String },
      userAgent: { type: String },
    },
    submissionStatus: {
      type: String,
      enum: SUBMISSION_STATUSES,
      default: "DRAFT",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "NOT_STARTED",
      index: true,
    },
    razorpayOrderId: { type: String, trim: true, index: true },
    razorpayPaymentId: { type: String, trim: true, index: true },
    verifiedAt: { type: Date },
    confirmationEmailSentAt: { type: Date },
    duplicatePaymentFlag: { type: Boolean, default: false },
    assignedEmployeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
      index: true,
    },
    assignedUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    assignedAt: { type: Date },
    currentWorkflowStatus: {
      type: String,
      enum: GUIDANCE_WORKFLOW_STATUSES,
      default: "AWAITING_PAYMENT",
      index: true,
    },
    lastCompletedStep: {
      type: Number,
      default: 1,
      min: 1,
    },
    lastStepTitle: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "Basic Details",
    },
    isPartialDraft: {
      type: Boolean,
      default: true,
      index: true,
    },
    leadFollowUpStatus: {
      type: String,
      enum: LEAD_FOLLOW_UP_STATUSES,
      default: "NEW_LEAD",
      index: true,
    },
    contactHistory: [
      {
        channel: {
          type: String,
          enum: ["whatsapp", "email", "phone", "meeting"],
          required: true,
        },
        summary: { type: String, required: true, maxlength: 1500 },
        outcome: { type: String, maxlength: 500, default: "" },
        nextFollowUpDate: { type: Date, default: null },
        contactedBy: {
          userId: { type: Schema.Types.ObjectId, ref: "User" },
          name: { type: String, required: true },
          email: { type: String },
        },
        contactedAt: { type: Date, default: Date.now },
      },
    ],
    internalNotes: [
      {
        note: { type: String, required: true, maxlength: 2000 },
        authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        authorName: { type: String, required: true },
        authorRole: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    refundRequest: {
      status: {
        type: String,
        enum: ["none", "requested", "approved", "processing", "refunded", "rejected"],
        default: "none",
      },
      reason: { type: String, maxlength: 1000, default: "" },
      requestedAt: { type: Date },
      reviewedAt: { type: Date },
      reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
      adminRemarks: { type: String, maxlength: 1000, default: "" },
    },
    dataDeletionRequestedAt: { type: Date },
    dataDeletionReason: { type: String, maxlength: 1000 },
    isAnonymized: { type: Boolean, default: false },
  },
  { timestamps: true }
);

CareerAssistanceRegistrationSchema.index({ createdAt: -1 });
CareerAssistanceRegistrationSchema.index({ paymentStatus: 1, currentWorkflowStatus: 1 });
CareerAssistanceRegistrationSchema.index({ email: 1, paymentStatus: 1 });

export const CareerAssistanceRegistration = mongoose.model<ICareerAssistanceRegistration>(
  "CareerAssistanceRegistration",
  CareerAssistanceRegistrationSchema
);
