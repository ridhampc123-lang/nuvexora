import mongoose, { Schema, Document } from "mongoose";

export type InternshipMode = "online" | "offline";
export type InternshipOfferStatus = "pending" | "issued" | "completed" | "cancelled";
export type InternshipOfferPaymentStatus = "pending" | "paid" | "free";

export interface IInternshipOffer extends Document {
  offerNumber: string;
  studentName: string;
  email: string;
  phone: string;
  collegeName?: string;
  semester?: string;
  fieldOfStudy?: string;
  courseName: string;
  durationLabel: string;
  durationDays: number;
  mode: InternshipMode;
  showModeOnLetter: boolean;
  timeSlot: string;
  startDate: Date;
  endDate: Date;
  amountInr: number;
  paymentStatus: InternshipOfferPaymentStatus;
  status: InternshipOfferStatus;
  downloadToken: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  notes?: string;
  certificateId?: mongoose.Types.ObjectId | null;
  issuedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InternshipOfferSchema = new Schema<IInternshipOffer>(
  {
    offerNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    studentName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true, index: true },
    collegeName: { type: String, default: "", trim: true },
    semester: { type: String, default: "", trim: true },
    fieldOfStudy: { type: String, default: "", trim: true },
    courseName: { type: String, required: true, trim: true },
    durationLabel: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true, min: 1 },
    mode: { type: String, enum: ["online", "offline"], required: true },
    showModeOnLetter: { type: Boolean, default: true },
    timeSlot: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    amountInr: { type: Number, required: true, min: 0, default: 0 },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "free"],
      default: "pending",
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "issued", "completed", "cancelled"],
      default: "pending",
      index: true,
    },
    downloadToken: { type: String, required: true },
    razorpayOrderId: { type: String, default: "" },
    razorpayPaymentId: { type: String, default: "" },
    notes: { type: String, default: "" },
    certificateId: { type: Schema.Types.ObjectId, ref: "Certificate", default: null },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

InternshipOfferSchema.index({ createdAt: -1 });

export const InternshipOffer = mongoose.model<IInternshipOffer>(
  "InternshipOffer",
  InternshipOfferSchema
);
