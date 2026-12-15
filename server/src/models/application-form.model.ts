import mongoose, { Schema, Document } from "mongoose";
import {
  FORM_FIELD_TYPES,
  PROFILE_SECTIONS,
  IFormFieldConfig,
} from "../constants/recruitment.constants.js";

export interface IApplicationForm extends Document {
  jobId: mongoose.Types.ObjectId;
  version: number;
  fields: IFormFieldConfig[];
  published: boolean;
  isDraft: boolean;
  publishedAt?: Date | null;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FieldValidationSchema = new Schema(
  {
    minLength: { type: Number },
    maxLength: { type: Number },
    min: { type: Number },
    max: { type: Number },
    pattern: { type: String },
    allowedFileTypes: [{ type: String }],
    maxFileSizeMB: { type: Number, default: 10 },
  },
  { _id: false }
);

const FormFieldSchema = new Schema<IFormFieldConfig>(
  {
    fieldId: { type: String, required: true, trim: true },
    standardKey: { type: String, trim: true },
    label: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    placeholder: { type: String, trim: true, maxlength: 300, default: "" },
    type: { type: String, enum: [...FORM_FIELD_TYPES], required: true },
    required: { type: Boolean, default: false },
    enabled: { type: Boolean, default: true },
    order: { type: Number, required: true, default: 0 },
    section: { type: String, enum: [...PROFILE_SECTIONS], default: "job_specific" },
    options: [{ type: String, trim: true }],
    validation: { type: FieldValidationSchema, default: undefined },
  },
  { _id: false }
);

const ApplicationFormSchema = new Schema<IApplicationForm>(
  {
    jobId: { type: Schema.Types.ObjectId, ref: "Career", required: true, index: true },
    version: { type: Number, required: true, default: 1 },
    fields: { type: [FormFieldSchema], default: [] },
    published: { type: Boolean, default: false, index: true },
    isDraft: { type: Boolean, default: true, index: true },
    publishedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

ApplicationFormSchema.index({ jobId: 1, version: 1 }, { unique: true });
ApplicationFormSchema.index({ jobId: 1, published: 1, version: -1 });

export const ApplicationForm = mongoose.model<IApplicationForm>(
  "ApplicationForm",
  ApplicationFormSchema
);
