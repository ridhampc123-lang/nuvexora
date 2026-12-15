import mongoose, { Schema, Document } from "mongoose";
import {
  CAREER_ASSISTANCE_CURRENCY,
  CAREER_ASSISTANCE_FEE_INR,
  CAREER_ASSISTANCE_FEE_PAISE,
  PAYMENT_STATUSES,
  type CareerAssistancePaymentStatus,
} from "../constants/career-assistance.constants.js";

export interface IWebhookEventRecord {
  eventId: string;
  event: string;
  receivedAt: Date;
  status?: string;
}

export interface ICareerAssistancePayment extends Document {
  registrationId: mongoose.Types.ObjectId;
  registrationReference: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  amount: number;
  amountInr: number;
  currency: string;
  paymentStatus: CareerAssistancePaymentStatus;
  signatureVerified: boolean;
  verificationMethod?: "checkout_signature" | "webhook" | "order_fetch_reconciliation";
  transactionReference?: string;
  paymentMethod?: string;
  capturedAt?: Date;
  failedReason?: string;
  isDuplicatePayment: boolean;
  reconciliationStatus: "none" | "duplicate_detected" | "refund_initiated" | "refunded" | "resolved";
  refundId?: string;
  refundAmount?: number;
  refundStatus?: string;
  refundedAt?: Date;
  refundNotes?: string;
  webhookEvents: IWebhookEventRecord[];
  createdAt: Date;
  updatedAt: Date;
}

const CareerAssistancePaymentSchema = new Schema<ICareerAssistancePayment>(
  {
    registrationId: {
      type: Schema.Types.ObjectId,
      ref: "CareerAssistanceRegistration",
      required: true,
      index: true,
    },
    registrationReference: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    razorpayOrderId: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    amount: {
      type: Number,
      required: true,
      default: CAREER_ASSISTANCE_FEE_PAISE,
    },
    amountInr: {
      type: Number,
      required: true,
      default: CAREER_ASSISTANCE_FEE_INR,
    },
    currency: {
      type: String,
      required: true,
      default: CAREER_ASSISTANCE_CURRENCY,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "ORDER_CREATED",
      index: true,
    },
    signatureVerified: { type: Boolean, default: false },
    verificationMethod: {
      type: String,
      enum: ["checkout_signature", "webhook", "order_fetch_reconciliation"],
    },
    transactionReference: { type: String, trim: true },
    paymentMethod: { type: String, trim: true },
    capturedAt: { type: Date },
    failedReason: { type: String, maxlength: 500 },
    isDuplicatePayment: { type: Boolean, default: false, index: true },
    reconciliationStatus: {
      type: String,
      enum: ["none", "duplicate_detected", "refund_initiated", "refunded", "resolved"],
      default: "none",
    },
    refundId: { type: String, trim: true },
    refundAmount: { type: Number },
    refundStatus: { type: String, trim: true },
    refundedAt: { type: Date },
    refundNotes: { type: String, maxlength: 1000 },
    webhookEvents: [
      {
        eventId: { type: String, required: true },
        event: { type: String, required: true },
        receivedAt: { type: Date, default: Date.now },
        status: { type: String },
      },
    ],
  },
  { timestamps: true }
);

CareerAssistancePaymentSchema.index({ razorpayOrderId: 1, registrationId: 1 });
CareerAssistancePaymentSchema.index({ "webhookEvents.eventId": 1 });
CareerAssistancePaymentSchema.index({ createdAt: -1 });

export const CareerAssistancePayment = mongoose.model<ICareerAssistancePayment>(
  "CareerAssistancePayment",
  CareerAssistancePaymentSchema
);
