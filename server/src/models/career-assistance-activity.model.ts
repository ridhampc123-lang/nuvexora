import mongoose, { Schema, Document } from "mongoose";

export interface ICareerAssistanceActivity extends Document {
  registrationId: mongoose.Types.ObjectId;
  action: string;
  performedBy: {
    userId?: mongoose.Types.ObjectId | null;
    name: string;
    role: string;
    source: "candidate" | "admin" | "employee" | "system" | "razorpay_webhook";
  };
  notes?: string;
  metadata?: Record<string, any>;
  timestamp: Date;
}

const CareerAssistanceActivitySchema = new Schema<ICareerAssistanceActivity>(
  {
    registrationId: {
      type: Schema.Types.ObjectId,
      ref: "CareerAssistanceRegistration",
      required: true,
      index: true,
    },
    action: { type: String, required: true, trim: true, maxlength: 160 },
    performedBy: {
      userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
      name: { type: String, required: true, trim: true },
      role: { type: String, required: true, trim: true },
      source: {
        type: String,
        enum: ["candidate", "admin", "employee", "system", "razorpay_webhook"],
        default: "system",
      },
    },
    notes: { type: String, maxlength: 2000, default: "" },
    metadata: { type: Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

CareerAssistanceActivitySchema.index({ registrationId: 1, timestamp: -1 });

export const CareerAssistanceActivity = mongoose.model<ICareerAssistanceActivity>(
  "CareerAssistanceActivity",
  CareerAssistanceActivitySchema
);
