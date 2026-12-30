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
exports.InternshipOfferConfig = void 0;
exports.getOrCreateInternshipOfferConfig = getOrCreateInternshipOfferConfig;
const mongoose_1 = __importStar(require("mongoose"));
const InternshipOfferConfigSchema = new mongoose_1.Schema({
    key: { type: String, required: true, unique: true, default: "default" },
    courses: {
        type: [String],
        default: [
            "Full Stack Web Development",
            "Frontend Engineering (React & Next.js)",
            "Backend & Cloud Architecture",
            "AI & Machine Learning",
            "UI/UX Product Design",
            "Data Science & Analytics",
        ],
    },
    durations: {
        type: [
            {
                label: { type: String, required: true, trim: true },
                days: { type: Number, required: true, min: 1 },
                priceInr: { type: Number, required: true, min: 0 },
                isActive: { type: Boolean, default: true },
            },
        ],
        default: [
            { label: "14 Days Internship", days: 14, priceInr: 999, isActive: true },
            { label: "28 Days Internship", days: 28, priceInr: 1999, isActive: true },
            { label: "45 Days Internship", days: 45, priceInr: 2999, isActive: true },
            { label: "60 Days Internship", days: 60, priceInr: 3999, isActive: true },
        ],
    },
    timeSlots: {
        type: [
            {
                label: { type: String, required: true, trim: true },
                startTime: { type: String, required: true, trim: true },
                endTime: { type: String, required: true, trim: true },
                isActive: { type: Boolean, default: true },
            },
        ],
        default: [
            { label: "Morning Batch", startTime: "10:00 AM", endTime: "01:00 PM", isActive: true },
            { label: "Afternoon Batch", startTime: "02:00 PM", endTime: "05:00 PM", isActive: true },
            { label: "Evening Batch", startTime: "06:00 PM", endTime: "08:30 PM", isActive: true },
        ],
    },
    allowOnline: { type: Boolean, default: true },
    allowOffline: { type: Boolean, default: true },
    showModeOnLetter: { type: Boolean, default: true },
    officeAddress: {
        type: String,
        default: "Softverra Technologies Studio, Global Delivery Center",
        trim: true,
    },
    signatoryName: { type: String, default: "Director of Engineering", trim: true },
    signatoryTitle: { type: String, default: "Softverra Technologies", trim: true },
    organizationName: { type: String, default: "Softverra Technologies", trim: true },
    isAcceptingApplications: { type: Boolean, default: true },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
exports.InternshipOfferConfig = mongoose_1.default.model("InternshipOfferConfig", InternshipOfferConfigSchema);
async function getOrCreateInternshipOfferConfig() {
    let config = await exports.InternshipOfferConfig.findOne({ key: "default" });
    if (!config) {
        config = await exports.InternshipOfferConfig.create({ key: "default" });
    }
    return config;
}
