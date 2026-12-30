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
exports.CertificateService = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const CertificateServiceSchema = new mongoose_1.Schema({
    categoryId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "CertificateCategory",
        required: true,
        index: true,
    },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    courseName: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    durations: [
        {
            label: { type: String, required: true, trim: true },
            days: { type: Number, required: true, min: 1 },
            priceInr: { type: Number, required: true, min: 0 },
            pricePaise: { type: Number, required: true, min: 0 },
            isActive: { type: Boolean, default: true },
        },
    ],
    basePricePaise: { type: Number, required: true, min: 0, default: 0 },
    formatPricing: {
        digitalPaise: { type: Number, default: 0, min: 0 },
        hardCopyPaise: { type: Number, default: 0, min: 0 },
    },
    requiredFields: [
        {
            key: { type: String, required: true, trim: true },
            label: { type: String, required: true, trim: true },
            type: {
                type: String,
                enum: ["text", "textarea", "date", "select", "number", "url"],
                default: "text",
            },
            required: { type: Boolean, default: false },
            placeholder: { type: String, default: "" },
            options: [{ type: String }],
            helpText: { type: String, default: "" },
        },
    ],
    requiredDocuments: [
        {
            key: { type: String, required: true, trim: true },
            label: { type: String, required: true, trim: true },
            required: { type: Boolean, default: false },
            maxSizeMb: { type: Number, default: 5 },
            allowedExtensions: [{ type: String }],
            helpText: { type: String, default: "" },
        },
    ],
    eligibilityRequirements: { type: String, default: "" },
    templateId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CertificateTemplate" },
    termsVersionId: { type: mongoose_1.Schema.Types.ObjectId, ref: "CertificateTermsVersion" },
    validityPolicy: {
        hasExpiry: { type: Boolean, default: false },
        validityMonths: { type: Number, default: null },
        renewalAllowed: { type: Boolean, default: false },
        policySummary: {
            type: String,
            default: "Lifetime validity unless revoked by Softverra Technologies.",
        },
    },
    numberingPrefix: { type: String, default: "NUV-CERT", uppercase: true, trim: true },
    instantIssuance: { type: Boolean, default: true },
    requiresDates: { type: Boolean, default: false },
    requiresAchievementDetails: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
}, {
    timestamps: true,
    collection: "certificate_services",
});
CertificateServiceSchema.index({ categoryId: 1, isActive: 1, isDeleted: 1 });
exports.CertificateService = mongoose_1.default.model("CertificateService", CertificateServiceSchema);
