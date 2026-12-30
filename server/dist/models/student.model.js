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
exports.Student = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const StudentSchema = new mongoose_1.Schema({
    studentId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: "", trim: true },
    collegeName: { type: String, default: "", trim: true },
    semester: { type: String, default: "", trim: true },
    fieldOfStudy: { type: String, default: "", trim: true },
    mode: { type: String, enum: ["online", "offline"], default: "online" },
    timeSlot: { type: String, default: "", trim: true },
    avatar: { type: String, default: "" },
    courseId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentCourse", index: true },
    batchId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentBatch", index: true },
    mentorId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", index: true },
    joiningDate: { type: Date, default: Date.now },
    completionDate: { type: Date },
    status: {
        type: String,
        enum: ["pending_activation", "active", "inactive", "suspended", "completed"],
        default: "pending_activation",
        index: true,
    },
    suspensionReason: { type: String, default: "" },
    bio: { type: String, default: "" },
    skills: [{ type: String, trim: true }],
    address: { type: String, default: "" },
    emergencyContact: { type: String, default: "" },
    timezone: { type: String, default: "Asia/Kolkata" },
    createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    lastActiveAt: { type: Date },
}, { timestamps: true });
StudentSchema.index({ batchId: 1, status: 1 });
StudentSchema.index({ mentorId: 1, status: 1 });
StudentSchema.index({ courseId: 1, status: 1 });
exports.Student = mongoose_1.default.model("Student", StudentSchema);
