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
exports.InternshipOffer = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const InternshipOfferSchema = new mongoose_1.Schema({
    offerNumber: {
        type: String,
        required: true,
        unique: true,
        uppercase: true,
        trim: true,
        index: true,
    },
    studentName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true, index: true },
    collegeName: { type: String, default: "", trim: true },
    semester: { type: String, default: "", trim: true },
    fieldOfStudy: { type: String, default: "", trim: true },
    courseName: { type: String, required: true, trim: true },
    durationLabel: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true, min: 1 },
    mode: { type: String, enum: ["online", "offline"], required: true },
    showModeOnLetter: { type: Boolean, default: true },
    timeSlot: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    amountInr: { type: Number, required: true, min: 0, default: 0 },
    paymentStatus: {
        type: String,
        enum: ["pending", "paid", "free"],
        default: "pending",
        index: true,
    },
    status: {
        type: String,
        enum: ["pending", "issued", "completed", "cancelled"],
        default: "pending",
        index: true,
    },
    downloadToken: { type: String, required: true },
    razorpayOrderId: { type: String, default: "" },
    razorpayPaymentId: { type: String, default: "" },
    notes: { type: String, default: "" },
    certificateId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Certificate", default: null },
    issuedAt: { type: Date, default: Date.now },
}, { timestamps: true });
InternshipOfferSchema.index({ createdAt: -1 });
exports.InternshipOffer = mongoose_1.default.model("InternshipOffer", InternshipOfferSchema);
