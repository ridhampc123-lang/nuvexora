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
exports.StudentTask = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const StoredFileMetaSchema = new mongoose_1.Schema({
    fileId: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    relativePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String },
    uploadedAt: { type: Date, default: Date.now },
}, { _id: false });
const StudentTaskSchema = new mongoose_1.Schema({
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    instructions: { type: String, default: "", trim: true },
    courseId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentCourse", index: true },
    batchId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    assignedStudentIds: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Student" }],
    assignToWholeBatch: { type: Boolean, default: false },
    deadline: { type: Date, required: true, index: true },
    priority: {
        type: String,
        enum: ["low", "medium", "high", "urgent"],
        default: "medium",
    },
    maxMarks: { type: Number, default: 100, min: 1 },
    evaluationCriteria: { type: String, default: "" },
    submissionRequirements: { type: String, default: "" },
    allowedFileTypes: {
        type: [String],
        default: [".pdf", ".docx", ".pptx", ".zip", ".jpg", ".jpeg", ".png", ".ts", ".tsx", ".js", ".py", ".java", ".cpp", ".txt", ".md"],
    },
    referenceDocuments: [StoredFileMetaSchema],
    isArchived: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });
exports.StudentTask = mongoose_1.default.model("StudentTask", StudentTaskSchema);
