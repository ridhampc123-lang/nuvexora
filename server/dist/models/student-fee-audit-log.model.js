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
exports.StudentFeeAuditLog = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const StudentFeeAuditLogSchema = new mongoose_1.Schema({
    studentId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Student",
        required: true,
        index: true,
    },
    feePlanId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "StudentFeePlan",
        index: true,
    },
    actorUserId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", index: true },
    actorName: { type: String, default: "System", trim: true },
    actorRole: { type: String, default: "SYSTEM", trim: true },
    action: {
        type: String,
        enum: [
            "FEE_PLAN_CREATED",
            "FEE_PRICE_CHANGED",
            "PHASE_ADDED",
            "PHASE_UPDATED",
            "PHASE_REMOVED",
            "PHASE_WAIVED",
            "PAYMENT_ORDER_CREATED",
            "PAYMENT_CAPTURED",
            "PAYMENT_FAILED",
            "MANUAL_PAYMENT_RECORDED",
            "PAYMENT_RECONCILED",
        ],
        required: true,
        index: true,
    },
    phaseId: { type: String },
    phaseTitle: { type: String, trim: true },
    previousValue: { type: mongoose_1.Schema.Types.Mixed },
    newValue: { type: mongoose_1.Schema.Types.Mixed },
    amountInr: { type: Number },
    description: { type: String, required: true, maxlength: 1000 },
    ipAddress: { type: String, default: "127.0.0.1" },
}, {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "student_fee_audit_logs",
});
StudentFeeAuditLogSchema.index({ studentId: 1, createdAt: -1 });
exports.StudentFeeAuditLog = mongoose_1.default.model("StudentFeeAuditLog", StudentFeeAuditLogSchema);
