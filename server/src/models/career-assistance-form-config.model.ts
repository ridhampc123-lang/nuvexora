import mongoose, { Schema, Document } from "mongoose";
import {
  DEFAULT_CAREER_ASSISTANCE_STEPS,
  type ICareerAssistanceFormStep,
} from "../constants/career-assistance-form-defaults.js";

export interface ICareerAssistanceFormConfig extends Document {
  configKey: string;
  steps: ICareerAssistanceFormStep[];
  updatedBy?: mongoose.Types.ObjectId | null;
  updatedAt: Date;
  createdAt: Date;
}

const FormFieldSchema = new Schema(
  {
    fieldKey: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    placeholder: { type: String, trim: true, default: "" },
    helperText: { type: String, trim: true, default: "" },
    type: {
      type: String,
      enum: ["text", "email", "phone", "select", "pills", "multi_select", "textarea", "url", "file_upload"],
      required: true,
    },
    required: { type: Boolean, default: false },
    enabled: { type: Boolean, default: true },
    isSystemCore: { type: Boolean, default: false },
    allowOther: { type: Boolean, default: false },
    options: [{ type: String, trim: true }],
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const FormStepSchema = new Schema(
  {
    stepId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true, default: "" },
    enabled: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    fields: [FormFieldSchema],
  },
  { _id: false }
);

const CareerAssistanceFormConfigSchema = new Schema<ICareerAssistanceFormConfig>(
  {
    configKey: { type: String, required: true, unique: true, default: "default" },
    steps: {
      type: [FormStepSchema],
      default: DEFAULT_CAREER_ASSISTANCE_STEPS,
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export const CareerAssistanceFormConfig = mongoose.model<ICareerAssistanceFormConfig>(
  "CareerAssistanceFormConfig",
  CareerAssistanceFormConfigSchema
);

export async function getActiveCareerAssistanceFormConfig(): Promise<ICareerAssistanceFormConfig> {
  let doc = await CareerAssistanceFormConfig.findOne({ configKey: "default" });
  if (!doc) {
    doc = await CareerAssistanceFormConfig.create({
      configKey: "default",
      steps: DEFAULT_CAREER_ASSISTANCE_STEPS,
    });
  }
  return doc;
}
