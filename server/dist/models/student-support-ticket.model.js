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
exports.StudentSupportTicket = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const TicketAttachmentSchema = new mongoose_1.Schema({
    fileId: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    relativePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
}, { _id: false });
const StudentSupportTicketSchema = new mongoose_1.Schema({
    ticketNumber: { type: String, required: true, unique: true, index: true },
    studentId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subject: { type: String, required: true, trim: true },
    category: {
        type: String,
        enum: ["Academic", "Technical", "Attendance", "Assignments", "Certificates", "Account", "Other"],
        default: "Academic",
    },
    description: { type: String, required: true, trim: true },
    priority: {
        type: String,
        enum: ["low", "medium", "high", "urgent"],
        default: "medium",
    },
    status: {
        type: String,
        enum: ["Open", "In Progress", "Waiting for Student", "Resolved", "Closed"],
        default: "Open",
        index: true,
    },
    assignedTo: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    attachments: [TicketAttachmentSchema],
    lastReplyAt: { type: Date, default: Date.now },
}, { timestamps: true });
exports.StudentSupportTicket = mongoose_1.default.model("StudentSupportTicket", StudentSupportTicketSchema);
