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
exports.CareerAssistanceGuidance = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const CareerAssistanceGuidanceSchema = new mongoose_1.Schema({
    registrationId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "CareerAssistanceRegistration",
        required: true,
        unique: true,
        index: true,
    },
    candidateProblem: { type: String, trim: true, maxlength: 4000, default: "" },
    assessment: { type: String, trim: true, maxlength: 5000, default: "" },
    identifiedProblems: [{ type: String, trim: true, maxlength: 300 }],
    identifiedWeaknesses: [{ type: String, trim: true, maxlength: 300 }],
    recommendations: [{ type: String, trim: true, maxlength: 500 }],
    guidancePlan: { type: String, trim: true, maxlength: 5000, default: "" },
    guidanceNotes: { type: String, trim: true, maxlength: 5000, default: "" },
    resourcesShared: [
        {
            title: { type: String, required: true, trim: true, maxlength: 200 },
            url: { type: String, trim: true, maxlength: 500, default: "" },
            category: { type: String, trim: true, maxlength: 80, default: "Guide" },
            notes: { type: String, trim: true, maxlength: 1000, default: "" },
            sharedBy: {
                userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
                name: { type: String, required: true },
            },
            sharedAt: { type: Date, default: Date.now },
        },
    ],
    sessionHistory: [
        {
            sessionDate: { type: Date, required: true },
            mode: {
                type: String,
                enum: ["video_call", "phone_call", "whatsapp", "email_review"],
                default: "video_call",
            },
            summary: { type: String, required: true, maxlength: 2000 },
            outcome: { type: String, required: true, maxlength: 1500 },
            nextFollowUpDate: { type: Date, default: null },
            recordedBy: {
                userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
                name: { type: String, required: true },
            },
            recordedAt: { type: Date, default: Date.now },
        },
    ],
    progress: { type: Number, min: 0, max: 100, default: 0 },
    completionStatus: {
        type: String,
        enum: ["not_started", "in_progress", "completed"],
        default: "not_started",
        index: true,
    },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true });
exports.CareerAssistanceGuidance = mongoose_1.default.model("CareerAssistanceGuidance", CareerAssistanceGuidanceSchema);
