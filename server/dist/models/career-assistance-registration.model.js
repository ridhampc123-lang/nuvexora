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
exports.CareerAssistanceRegistration = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const career_assistance_constants_js_1 = require("../constants/career-assistance.constants.js");
const CareerAssistanceRegistrationSchema = new mongoose_1.Schema({
    registrationReference: {
        type: String,
        required: true,
        unique: true,
        index: true,
        trim: true,
    },
    publicAccessTokenHash: {
        type: String,
        required: true,
        select: false,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, required: true, lowercase: true, trim: true, index: true, maxlength: 180 },
    phone: { type: String, required: true, trim: true, index: true, maxlength: 20 },
    whatsapp: { type: String, trim: true, maxlength: 20, default: "" },
    city: { type: String, trim: true, maxlength: 100, default: "" },
    state: { type: String, trim: true, maxlength: 100, default: "" },
    education: {
        highestQualification: { type: String, trim: true, maxlength: 150, default: "" },
        collegeUniversity: { type: String, trim: true, maxlength: 200, default: "" },
        passingYear: { type: String, trim: true, maxlength: 20, default: "" },
        currentEducationStatus: { type: String, trim: true, maxlength: 100, default: "" },
        additionalCertifications: { type: String, trim: true, maxlength: 500, default: "" },
    },
    qualification: { type: String, trim: true, maxlength: 150, default: "" },
    passingYear: { type: String, trim: true, maxlength: 20, default: "" },
    careerStatus: {
        type: String,
        enum: career_assistance_constants_js_1.CAREER_STATUS_OPTIONS,
        default: "Fresher",
        index: true,
    },
    desiredRole: { type: String, trim: true, maxlength: 150, default: "" },
    preferredIndustry: { type: String, trim: true, maxlength: 150, default: "" },
    experience: { type: String, trim: true, maxlength: 100, default: "" },
    currentEmploymentStatus: { type: String, trim: true, maxlength: 120, default: "" },
    technicalSkills: [{ type: String, trim: true, maxlength: 80 }],
    programmingLanguages: [{ type: String, trim: true, maxlength: 80 }],
    frameworksTechnologies: [{ type: String, trim: true, maxlength: 80 }],
    nonTechnicalSkills: [{ type: String, trim: true, maxlength: 80 }],
    relevantTools: [{ type: String, trim: true, maxlength: 80 }],
    careerChallenges: [{ type: String, trim: true, maxlength: 200 }],
    careerProblemDescription: { type: String, trim: true, maxlength: 4000, default: "" },
    expectedGuidance: { type: String, trim: true, maxlength: 2500, default: "" },
    dynamicAnswers: { type: mongoose_1.Schema.Types.Mixed, default: {} },
    resumeFileReference: {
        fileId: { type: String },
        originalName: { type: String },
        storedName: { type: String },
        relativePath: { type: String },
        mimeType: { type: String },
        sizeBytes: { type: Number },
        uploadedAt: { type: Date },
    },
    linkedinUrl: { type: String, trim: true, maxlength: 400, default: "" },
    githubUrl: { type: String, trim: true, maxlength: 400, default: "" },
    portfolioUrl: { type: String, trim: true, maxlength: 400, default: "" },
    consentRecords: {
        privacyPolicyAccepted: { type: Boolean, default: false },
        termsAccepted: { type: Boolean, default: false },
        programTermsAccepted: { type: Boolean, default: false },
        refundPolicyAccepted: { type: Boolean, default: false },
        contactConsentAccepted: { type: Boolean, default: false },
        consentedAt: { type: Date },
        ipAddress: { type: String },
        userAgent: { type: String },
    },
    submissionStatus: {
        type: String,
        enum: career_assistance_constants_js_1.SUBMISSION_STATUSES,
        default: "DRAFT",
        index: true,
    },
    paymentStatus: {
        type: String,
        enum: career_assistance_constants_js_1.PAYMENT_STATUSES,
        default: "NOT_STARTED",
        index: true,
    },
    razorpayOrderId: { type: String, trim: true, index: true },
    razorpayPaymentId: { type: String, trim: true, index: true },
    verifiedAt: { type: Date },
    confirmationEmailSentAt: { type: Date },
    duplicatePaymentFlag: { type: Boolean, default: false },
    assignedEmployeeId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Employee",
        default: null,
        index: true,
    },
    assignedUserId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
        default: null,
        index: true,
    },
    assignedAt: { type: Date },
    currentWorkflowStatus: {
        type: String,
        enum: career_assistance_constants_js_1.GUIDANCE_WORKFLOW_STATUSES,
        default: "AWAITING_PAYMENT",
        index: true,
    },
    lastCompletedStep: {
        type: Number,
        default: 1,
        min: 1,
    },
    lastStepTitle: {
        type: String,
        trim: true,
        maxlength: 120,
        default: "Basic Details",
    },
    isPartialDraft: {
        type: Boolean,
        default: true,
        index: true,
    },
    leadFollowUpStatus: {
        type: String,
        enum: career_assistance_constants_js_1.LEAD_FOLLOW_UP_STATUSES,
        default: "NEW_LEAD",
        index: true,
    },
    contactHistory: [
        {
            channel: {
                type: String,
                enum: ["whatsapp", "email", "phone", "meeting"],
                required: true,
            },
            summary: { type: String, required: true, maxlength: 1500 },
            outcome: { type: String, maxlength: 500, default: "" },
            nextFollowUpDate: { type: Date, default: null },
            contactedBy: {
                userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
                name: { type: String, required: true },
                email: { type: String },
            },
            contactedAt: { type: Date, default: Date.now },
        },
    ],
    internalNotes: [
        {
            note: { type: String, required: true, maxlength: 2000 },
            authorId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
            authorName: { type: String, required: true },
            authorRole: { type: String, required: true },
            createdAt: { type: Date, default: Date.now },
        },
    ],
    refundRequest: {
        status: {
            type: String,
            enum: ["none", "requested", "approved", "processing", "refunded", "rejected"],
            default: "none",
        },
        reason: { type: String, maxlength: 1000, default: "" },
        requestedAt: { type: Date },
        reviewedAt: { type: Date },
        reviewedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
        adminRemarks: { type: String, maxlength: 1000, default: "" },
    },
    dataDeletionRequestedAt: { type: Date },
    dataDeletionReason: { type: String, maxlength: 1000 },
    isAnonymized: { type: Boolean, default: false },
}, { timestamps: true });
CareerAssistanceRegistrationSchema.index({ createdAt: -1 });
CareerAssistanceRegistrationSchema.index({ paymentStatus: 1, currentWorkflowStatus: 1 });
CareerAssistanceRegistrationSchema.index({ email: 1, paymentStatus: 1 });
exports.CareerAssistanceRegistration = mongoose_1.default.model("CareerAssistanceRegistration", CareerAssistanceRegistrationSchema);
