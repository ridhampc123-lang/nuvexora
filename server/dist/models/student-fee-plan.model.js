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
exports.StudentFeePlan = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const StudentFeePhaseSchema = new mongoose_1.Schema({
    phaseNumber: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    amountPaise: { type: Number, required: true, min: 0 },
    amountInr: { type: Number, required: true, min: 0 },
    paidAmountPaise: { type: Number, default: 0, min: 0 },
    paidAmountInr: { type: Number, default: 0, min: 0 },
    dueDate: { type: Date },
    status: {
        type: String,
        enum: ["pending", "partially_paid", "paid", "waived"],
        default: "pending",
    },
    paidAt: { type: Date },
    lastPaymentId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentFeePayment" },
}, { timestamps: true });
const StudentFeePlanSchema = new mongoose_1.Schema({
    studentId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Student",
        required: true,
        unique: true,
        index: true,
    },
    currency: { type: String, default: "INR", uppercase: true, trim: true },
    totalAmountPaise: { type: Number, default: 0, min: 0 },
    totalAmountInr: { type: Number, default: 0, min: 0 },
    paidAmountPaise: { type: Number, default: 0, min: 0 },
    paidAmountInr: { type: Number, default: 0, min: 0 },
    pendingAmountPaise: { type: Number, default: 0, min: 0 },
    pendingAmountInr: { type: Number, default: 0, min: 0 },
    status: {
        type: String,
        enum: ["unassigned", "pending", "partially_paid", "paid", "overpaid"],
        default: "unassigned",
        index: true,
    },
    notes: { type: String, default: "", trim: true, maxlength: 1000 },
    phases: { type: [StudentFeePhaseSchema], default: [] },
    createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
}, {
    timestamps: true,
    collection: "student_fee_plans",
});
exports.StudentFeePlan = mongoose_1.default.model("StudentFeePlan", StudentFeePlanSchema);
