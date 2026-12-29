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
exports.CertificatePayment = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const CertificatePaymentSchema = new mongoose_1.Schema({
    applicationId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "CertificateApplication",
        required: true,
        index: true,
    },
    applicationReference: { type: String, required: true, index: true },
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", index: true },
    applicantEmail: { type: String, required: true, lowercase: true, trim: true },
    razorpayOrderId: { type: String, required: true, unique: true, index: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true, index: true },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR", uppercase: true },
    status: {
        type: String,
        enum: [
            "created",
            "pending",
            "authorized",
            "captured",
            "failed",
            "cancelled",
            "refunded",
            "partially_refunded",
        ],
        default: "created",
        index: true,
    },
    method: { type: String },
    verificationStatus: {
        type: String,
        enum: ["unverified", "signature_verified", "api_verified", "webhook_verified", "failed"],
        default: "unverified",
    },
    capturedAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String },
    refundId: { type: String },
    refundAmountPaise: { type: Number },
    refundReason: { type: String },
    refundedAt: { type: Date },
    webhookEventIds: [{ type: String }],
    metadata: { type: mongoose_1.Schema.Types.Mixed },
}, {
    timestamps: true,
    collection: "certificate_payments",
});
CertificatePaymentSchema.index({ createdAt: -1, status: 1 });
CertificatePaymentSchema.index({ applicationId: 1 }, { unique: true, partialFilterExpression: { status: "created" } });
exports.CertificatePayment = mongoose_1.default.model("CertificatePayment", CertificatePaymentSchema);
