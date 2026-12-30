import mongoose, { Schema, Document } from "mongoose";

export interface IInternshipDurationOption {
  label: string;
  days: number;
  priceInr: number;
  isActive: boolean;
}

export interface IInternshipTimeSlot {
  label: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface IInternshipOfferConfig extends Document {
  key: string;
  courses: string[];
  durations: IInternshipDurationOption[];
  timeSlots: IInternshipTimeSlot[];
  allowOnline: boolean;
  allowOffline: boolean;
  showModeOnLetter: boolean;
  officeAddress: string;
  signatoryName: string;
  signatoryTitle: string;
  organizationName: string;
  isAcceptingApplications: boolean;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InternshipOfferConfigSchema = new Schema<IInternshipOfferConfig>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    courses: {
      type: [String],
      default: [
        "Full Stack Web Development",
        "Frontend Engineering (React & Next.js)",
        "Backend & Cloud Architecture",
        "AI & Machine Learning",
        "UI/UX Product Design",
        "Data Science & Analytics",
      ],
    },
    durations: {
      type: [
        {
          label: { type: String, required: true, trim: true },
          days: { type: Number, required: true, min: 1 },
          priceInr: { type: Number, required: true, min: 0 },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [
        { label: "14 Days Internship", days: 14, priceInr: 999, isActive: true },
        { label: "28 Days Internship", days: 28, priceInr: 1999, isActive: true },
        { label: "45 Days Internship", days: 45, priceInr: 2999, isActive: true },
        { label: "60 Days Internship", days: 60, priceInr: 3999, isActive: true },
      ],
    },
    timeSlots: {
      type: [
        {
          label: { type: String, required: true, trim: true },
          startTime: { type: String, required: true, trim: true },
          endTime: { type: String, required: true, trim: true },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [
        { label: "Morning Batch", startTime: "10:00 AM", endTime: "01:00 PM", isActive: true },
        { label: "Afternoon Batch", startTime: "02:00 PM", endTime: "05:00 PM", isActive: true },
        { label: "Evening Batch", startTime: "06:00 PM", endTime: "08:30 PM", isActive: true },
      ],
    },
    allowOnline: { type: Boolean, default: true },
    allowOffline: { type: Boolean, default: true },
    showModeOnLetter: { type: Boolean, default: true },
    officeAddress: {
      type: String,
      default: "Softverra Technologies Studio, Global Delivery Center",
      trim: true,
    },
    signatoryName: { type: String, default: "Director of Engineering", trim: true },
    signatoryTitle: { type: String, default: "Softverra Technologies", trim: true },
    organizationName: { type: String, default: "Softverra Technologies", trim: true },
    isAcceptingApplications: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const InternshipOfferConfig = mongoose.model<IInternshipOfferConfig>(
  "InternshipOfferConfig",
  InternshipOfferConfigSchema
);

export async function getOrCreateInternshipOfferConfig(): Promise<IInternshipOfferConfig> {
  let config = await InternshipOfferConfig.findOne({ key: "default" });
  if (!config) {
    config = await InternshipOfferConfig.create({ key: "default" });
  }
  return config;
}
