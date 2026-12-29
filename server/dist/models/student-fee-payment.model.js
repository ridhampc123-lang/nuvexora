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
exports.StudentFeePayment = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const StudentFeePaymentSchema = new mongoose_1.Schema({
    studentId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Student",
        required: true,
        index: true,
    },
    studentCode: { type: String, required: true, trim: true, uppercase: true },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, required: true, lowercase: true, trim: true },
    feePlanId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "StudentFeePlan",
        required: true,
        index: true,
    },
    phaseId: { type: mongoose_1.Schema.Types.ObjectId, required: true, index: true },
    phaseNumber: { type: Number, required: true, min: 1 },
    phaseTitle: { type: String, required: true, trim: true },
    paymentSource: {
        type: String,
        enum: ["razorpay", "manual"],
        default: "razorpay",
        index: true,
    },
    razorpayOrderId: { type: String, trim: true, unique: true, sparse: true, index: true },
    razorpayPaymentId: { type: String, trim: true, unique: true, sparse: true, index: true },
    referenceNumber: { type: String, trim: true },
    amountPaise: { type: Number, required: true, min: 100 },
    amountInr: { type: Number, required: true, min: 1 },
    currency: { type: String, default: "INR", uppercase: true },
    method: { type: String, trim: true },
    status: {
        type: String,
        enum: ["created", "pending", "authorized", "captured", "failed", "cancelled", "refunded"],
        default: "created",
        index: true,
    },
    verificationStatus: {
        type: String,
        enum: ["unverified", "signature_verified", "api_verified", "admin_recorded", "failed"],
        default: "unverified",
    },
    capturedAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String, maxlength: 500 },
    notes: { type: String, maxlength: 500 },
    recordedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    recordedByName: { type: String, trim: true },
}, {
    timestamps: true,
    collection: "student_fee_payments",
});
StudentFeePaymentSchema.index({ studentId: 1, createdAt: -1 });
StudentFeePaymentSchema.index({ status: 1, createdAt: -1 });
StudentFeePaymentSchema.index({ feePlanId: 1, phaseId: 1 });
exports.StudentFeePayment = mongoose_1.default.model("StudentFeePayment", StudentFeePaymentSchema);
