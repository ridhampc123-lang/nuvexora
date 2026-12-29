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
exports.CertificateApplication = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const CertificateApplicationSchema = new mongoose_1.Schema({
    applicationReference: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", index: true },
    guestAccessTokenHash: { type: String, required: true, select: false },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    mobile: { type: String, required: true, trim: true },
    categoryId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CertificateCategory", required: true, index: true },
    serviceId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CertificateService", required: true, index: true },
    templateId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CertificateTemplate" },
    courseName: { type: String, required: true, trim: true },
    durationLabel: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true, min: 1 },
    certificateFormat: {
        type: String,
        enum: ["digital", "digital_and_hardcopy"],
        default: "digital",
    },
    relevantStartDate: { type: Date },
    relevantEndDate: { type: Date },
    achievementDetails: { type: String, default: "" },
    customFields: { type: mongoose_1.Schema.Types.Mixed, default: {} },
    supportingDocuments: [
        {
            key: { type: String, required: true },
            fileId: { type: String, required: true },
            originalName: { type: String, required: true },
            storedName: { type: String, required: true },
            relativePath: { type: String, required: true },
            mimeType: { type: String, required: true },
            sizeBytes: { type: Number, required: true },
            uploadedAt: { type: Date, default: Date.now },
        },
    ],
    priceSnapshot: {
        basePricePaise: { type: Number, required: true },
        durationPricePaise: { type: Number, required: true },
        formatPricePaise: { type: Number, default: 0 },
        totalPaise: { type: Number, required: true },
        currency: { type: String, default: "INR" },
        capturedAt: { type: Date, default: Date.now },
        serviceTitle: { type: String, required: true },
        categoryName: { type: String, required: true },
        durationLabel: { type: String, required: true },
    },
    termsAcceptance: {
        termsVersionId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CertificateTermsVersion" },
        version: { type: String, required: true },
        acceptedAt: { type: Date, required: true },
        ipAddress: { type: String, default: "127.0.0.1" },
        applicantIdentity: { type: String, required: true },
    },
    eligibilityVerified: { type: Boolean, default: false },
    status: {
        type: String,
        enum: [
            "draft",
            "submitted",
            "payment_pending",
            "paid",
            "generation_pending",
            "issued",
            "generation_failed",
            "revoked",
            "refunded",
            "cancelled",
        ],
        default: "submitted",
        index: true,
    },
    paymentStatus: {
        type: String,
        enum: [
            "unpaid",
            "created",
            "pending",
            "authorized",
            "captured",
            "failed",
            "cancelled",
            "refunded",
            "partially_refunded",
        ],
        default: "unpaid",
        index: true,
    },
    certificateId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Certificate" },
    lastGenerationError: { type: String },
    internalNotes: [
        {
            note: { type: String, required: true },
            addedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
            addedByName: { type: String, required: true },
            addedAt: { type: Date, default: Date.now },
        },
    ],
    isDeleted: { type: Boolean, default: false },
}, {
    timestamps: true,
    collection: "certificate_applications",
});
CertificateApplicationSchema.index({ email: 1, serviceId: 1, durationLabel: 1, status: 1 });
CertificateApplicationSchema.index({ createdAt: -1 });
exports.CertificateApplication = mongoose_1.default.model("CertificateApplication", CertificateApplicationSchema);
