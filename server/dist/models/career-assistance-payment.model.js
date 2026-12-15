"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.CareerAssistancePayment = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const career_assistance_constants_js_1 = require("../constants/career-assistance.constants.js");
const CareerAssistancePaymentSchema = new mongoose_1.Schema({
    registrationId: {
        type: mongoose_1.Schema.Types.ObjectId,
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
        default: career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_PAISE,
    },
    amountInr: {
        type: Number,
        required: true,
        default: career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_INR,
    },
    currency: {
        type: String,
        required: true,
        default: career_assistance_constants_js_1.CAREER_ASSISTANCE_CURRENCY,
    },
    paymentStatus: {
        type: String,
        enum: career_assistance_constants_js_1.PAYMENT_STATUSES,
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
}, { timestamps: true });
CareerAssistancePaymentSchema.index({ razorpayOrderId: 1, registrationId: 1 });
CareerAssistancePaymentSchema.index({ "webhookEvents.eventId": 1 });
CareerAssistancePaymentSchema.index({ createdAt: -1 });
exports.CareerAssistancePayment = mongoose_1.default.model("CareerAssistancePayment", CareerAssistancePaymentSchema);
