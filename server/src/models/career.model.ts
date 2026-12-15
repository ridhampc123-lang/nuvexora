import mongoose, { Schema, Document } from "mongoose";
import crypto from "crypto";
import {
  JOB_STATUSES,
  JobStatus,
  EMPLOYMENT_TYPES,
  EmploymentType,
  WORK_ARRANGEMENTS,
  WorkArrangement,
} from "../constants/recruitment.constants.js";

export interface ICareer extends Document {
  title: string;
  slug: string;
  department: string;
  location: string;
  type: "Full-Time" | "Part-Time" | "Contract" | "Remote";
  employmentType: EmploymentType;
  workArrangement: WorkArrangement;
  experienceLevel: string;
  experienceRequirement: string;
  salaryRange?: string;
  description: string;
  requirements: string[];
  requiredSkills: string[];
  qualifications: string[];
  responsibilities: string[];
  openingsCount?: number;
  applicationDeadline?: Date | null;
  status: JobStatus;
  isOpen: boolean;
  applicationToken: string;
  linkActive: boolean;
  linkExpiresAt?: Date | null;
  showDescriptionOnPublicForm: boolean;
  publishedFormVersion: number;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export const generatePermanentJobToken = (title: string): string => {
  const baseSlug = (title || "job-opening")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 48) || "position";
  const randomSuffix = crypto.randomBytes(6).toString("hex");
  return `${baseSlug}-${randomSuffix}`;
};

export const generateJobSlug = (title: string): string => {
  return (
    (title || "job-opening")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "") || "position"
  );
};

const CareerSchema = new Schema<ICareer>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, trim: true, index: true },
    department: { type: String, required: true, trim: true, default: "Engineering" },
    location: { type: String, required: true, trim: true, default: "Remote / Hybrid" },
    type: {
      type: String,
      enum: ["Full-Time", "Part-Time", "Contract", "Remote"],
      default: "Full-Time",
    },
    employmentType: {
      type: String,
      enum: [...EMPLOYMENT_TYPES],
      default: "Full-Time",
    },
    workArrangement: {
      type: String,
      enum: [...WORK_ARRANGEMENTS],
      default: "Hybrid",
    },
    experienceLevel: { type: String, required: true, default: "1 - 3 Years" },
    experienceRequirement: { type: String, trim: true, default: "1 - 3 Years" },
    salaryRange: { type: String, default: "" },
    description: { type: String, required: true },
    requirements: [{ type: String }],
    requiredSkills: [{ type: String }],
    qualifications: [{ type: String }],
    responsibilities: [{ type: String }],
    openingsCount: { type: Number, min: 1, default: 1 },
    applicationDeadline: { type: Date, default: null },
    status: {
      type: String,
      enum: [...JOB_STATUSES],
      default: "draft",
      index: true,
    },
    isOpen: { type: Boolean, default: true },
    applicationToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    linkActive: { type: Boolean, default: true, index: true },
    linkExpiresAt: { type: Date, default: null },
    showDescriptionOnPublicForm: { type: Boolean, default: true },
    publishedFormVersion: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

CareerSchema.pre("validate", function (next) {
  if (!this.slug && this.title) {
    this.slug = generateJobSlug(this.title);
  }
  if (!this.applicationToken) {
    this.applicationToken = generatePermanentJobToken(this.title || "position");
  }
  if (!this.experienceRequirement && this.experienceLevel) {
    this.experienceRequirement = this.experienceLevel;
  }
  if (this.experienceRequirement && !this.experienceLevel) {
    this.experienceLevel = this.experienceRequirement;
  }
  if (this.employmentType && !this.type) {
    this.type = (["Full-Time", "Part-Time", "Contract", "Remote"].includes(this.employmentType)
      ? this.employmentType
      : "Full-Time") as any;
  }
  this.isOpen = this.status === "active";
  next();
});

export const Career = mongoose.model<ICareer>("Career", CareerSchema);
export const JobPosition = Career;
