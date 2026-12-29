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
exports.LearningResource = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const ResourceFileSchema = new mongoose_1.Schema({
    fileId: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    relativePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
}, { _id: false });
const LearningResourceSchema = new mongoose_1.Schema({
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    type: {
        type: String,
        enum: [
            "pdf",
            "document",
            "presentation",
            "video",
            "tutorial_url",
            "reference",
            "project_guideline",
            "practice_assignment",
        ],
        required: true,
    },
    courseId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentCourse", index: true },
    batchId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    externalUrl: { type: String, default: "", trim: true },
    file: { type: ResourceFileSchema, default: undefined },
    isPublished: { type: Boolean, default: true, index: true },
    accessScope: {
        type: String,
        enum: ["all_students", "course", "batch", "selected_students"],
        default: "batch",
    },
    allowedStudentIds: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Student" }],
    completedByStudentIds: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Student" }],
    uploadedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    version: { type: Number, default: 1 },
}, { timestamps: true });
exports.LearningResource = mongoose_1.default.model("LearningResource", LearningResourceSchema);
