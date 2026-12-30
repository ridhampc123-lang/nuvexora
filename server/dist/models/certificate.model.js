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
exports.Certificate = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const CertificateSchema = new mongoose_1.Schema({
    certificateNumber: { type: String, required: true, unique: true, index: true },
    applicationId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "CertificateApplication",
        required: true,
        unique: true,
        index: true,
    },
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", index: true },
    categoryId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CertificateCategory", required: true },
    serviceId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CertificateService", required: true },
    templateId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CertificateTemplate" },
    recipientName: { type: String, required: true, trim: true },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    courseName: { type: String, required: true, trim: true },
    categoryName: { type: String, required: true, trim: true },
    durationLabel: { type: String, required: true, trim: true },
    achievementDetails: { type: String, default: "" },
    issueDate: { type: Date, required: true, default: Date.now },
    expiryDate: { type: Date, default: null },
    signatoryName: { type: String, required: true },
    signatoryTitle: { type: String, required: true },
    issuingOrganization: { type: String, default: "Softverra Technologies" },
    verificationUrl: { type: String, required: true },
    qrCodeDataUrl: { type: String, required: true },
    pdfStoragePath: { type: String, required: true },
    pdfFileName: { type: String, required: true },
    pdfFileSizeBytes: { type: Number, required: true },
    pdfSha256: { type: String, required: true },
    status: {
        type: String,
        enum: ["valid", "revoked", "expired"],
        default: "valid",
        index: true,
    },
    revokedAt: { type: Date },
    revokedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    revocationReason: { type: String },
    generationAttempts: { type: Number, default: 1 },
    previousPdfVersions: [
        {
            pdfStoragePath: { type: String, required: true },
            pdfFileName: { type: String, required: true },
            pdfSha256: { type: String, required: true },
            archivedAt: { type: Date, default: Date.now },
        },
    ],
    issuedAt: { type: Date, default: Date.now },
    isImmutable: { type: Boolean, default: true },
}, {
    timestamps: true,
    collection: "certificates",
});
CertificateSchema.index({ recipientEmail: 1, issuedAt: -1 });
exports.Certificate = mongoose_1.default.model("Certificate", CertificateSchema);
