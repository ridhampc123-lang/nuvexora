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
exports.StudentPortalSettings = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const StudentPortalSettingsSchema = new mongoose_1.Schema({
    key: { type: String, default: "default", unique: true },
    timezone: { type: String, default: "Asia/Kolkata" },
    maxUploadSizeMb: { type: Number, default: 15, min: 1, max: 50 },
    allowedSubmissionExtensions: {
        type: [String],
        default: [
            ".pdf",
            ".docx",
            ".pptx",
            ".zip",
            ".jpg",
            ".jpeg",
            ".png",
            ".ts",
            ".tsx",
            ".js",
            ".jsx",
            ".py",
            ".java",
            ".cpp",
            ".c",
            ".txt",
            ".md",
        ],
    },
    autoOverdueEnabled: { type: Boolean, default: true },
    meetingReminderMinutes: { type: Number, default: 30, min: 5, max: 1440 },
    attendanceThresholdPercent: { type: Number, default: 75, min: 0, max: 100 },
    allowStudentCorrectionRequests: { type: Boolean, default: true },
    enableEmailNotifications: { type: Boolean, default: true },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
exports.StudentPortalSettings = mongoose_1.default.model("StudentPortalSettings", StudentPortalSettingsSchema);
