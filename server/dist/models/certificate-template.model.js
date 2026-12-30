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
exports.CertificateTemplate = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const CertificateTemplateSchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    layoutType: {
        type: String,
        enum: ["classic_corporate", "modern_executive", "internship_formal", "achievement_gold"],
        default: "classic_corporate",
    },
    primaryColor: { type: String, default: "#0F172A" },
    accentColor: { type: String, default: "#1D4ED8" },
    organizationName: { type: String, default: "Softverra Technologies" },
    headerTitle: { type: String, default: "CERTIFICATE" },
    subtitle: { type: String, default: "OF COMPLETION & ACHIEVEMENT" },
    bodyTemplate: {
        type: String,
        default: "This is to certify that {{recipientName}} has successfully completed {{courseName}} ({{durationLabel}}) under Softverra Technologies.",
    },
    footerText: {
        type: String,
        default: "Verify authenticity at softverra.tech/verify using the certificate ID or QR code.",
    },
    signatoryName: { type: String, default: "Authorized Signatory" },
    signatoryTitle: { type: String, default: "Director of Engineering & Training, Softverra Technologies" },
    showDuration: { type: Boolean, default: true },
    showQrCode: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
}, {
    timestamps: true,
    collection: "certificate_templates",
});
exports.CertificateTemplate = mongoose_1.default.model("CertificateTemplate", CertificateTemplateSchema);
