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
exports.OnlineMeeting = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const AttachmentSchema = new mongoose_1.Schema({
    fileId: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    relativePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
}, { _id: false });
const OnlineMeetingSchema = new mongoose_1.Schema({
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    agenda: { type: String, default: "", trim: true },
    platform: {
        type: String,
        enum: ["Google Meet", "Zoom", "Microsoft Teams", "Other"],
        default: "Google Meet",
    },
    meetingUrl: { type: String, required: true, trim: true },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true },
    timezone: { type: String, default: "Asia/Kolkata" },
    courseId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentCourse", index: true },
    batchId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    assignedStudentIds: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Student" }],
    hostId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    hostName: { type: String, required: true },
    status: {
        type: String,
        enum: ["scheduled", "rescheduled", "completed", "cancelled"],
        default: "scheduled",
        index: true,
    },
    notes: { type: String, default: "" },
    recordingUrl: { type: String, default: "" },
    attachments: [AttachmentSchema],
    reminderSentAt: { type: Date },
}, { timestamps: true });
exports.OnlineMeeting = mongoose_1.default.model("OnlineMeeting", OnlineMeetingSchema);
