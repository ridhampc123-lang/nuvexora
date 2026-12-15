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
exports.JobApplication = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const recruitment_constants_js_1 = require("../constants/recruitment.constants.js");
const ApplicationAnswerSchema = new mongoose_1.Schema({
    fieldId: { type: String, required: true },
    standardKey: { type: String },
    label: { type: String, required: true },
    type: { type: String, required: true },
    section: { type: String, enum: [...recruitment_constants_js_1.PROFILE_SECTIONS], default: "job_specific" },
    value: { type: mongoose_1.Schema.Types.Mixed },
}, { _id: false });
const ApplicationAttachmentSchema = new mongoose_1.Schema({
    fileId: { type: String, required: true },
    fieldId: { type: String, required: true },
    fieldLabel: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    relativePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    isResume: { type: Boolean, default: false },
    uploadedAt: { type: Date, default: Date.now },
}, { _id: false });
const JobApplicationSchema = new mongoose_1.Schema({
    applicationReference: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    jobId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Career",
        required: true,
        index: true,
    },
    formVersion: {
        type: Number,
        required: true,
        default: 1,
    },
    candidateInformation: {
        fullName: { type: String, trim: true, default: "Candidate" },
        email: { type: String, trim: true, lowercase: true, default: "" },
        phone: { type: String, trim: true, default: "" },
        location: { type: String, trim: true, default: "" },
        qualification: { type: String, trim: true, default: "" },
        experience: { type: String, trim: true, default: "" },
    },
    answers: { type: [ApplicationAnswerSchema], default: [] },
    attachments: { type: [ApplicationAttachmentSchema], default: [] },
    resumeFile: {
        type: new mongoose_1.Schema({
            fileId: { type: String, required: true },
            originalName: { type: String, required: true },
            storedName: { type: String, required: true },
            relativePath: { type: String, required: true },
            mimeType: { type: String, required: true },
            sizeBytes: { type: Number, required: true },
        }, { _id: false }),
        default: null,
    },
    status: {
        type: String,
        enum: [...recruitment_constants_js_1.APPLICATION_STATUSES],
        default: "New",
        index: true,
    },
    submittedAt: { type: Date, default: Date.now, index: true },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    submissionMeta: {
        ipAddress: { type: String },
        userAgent: { type: String },
        source: { type: String },
    },
}, { timestamps: true });
JobApplicationSchema.index({ jobId: 1, submittedAt: -1 });
JobApplicationSchema.index({ jobId: 1, status: 1 });
JobApplicationSchema.index({ jobId: 1, "candidateInformation.email": 1 });
exports.JobApplication = mongoose_1.default.model("JobApplication", JobApplicationSchema);
