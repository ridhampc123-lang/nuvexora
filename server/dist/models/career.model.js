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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobPosition = exports.Career = exports.generateJobSlug = exports.generatePermanentJobToken = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const crypto_1 = __importDefault(require("crypto"));
const recruitment_constants_js_1 = require("../constants/recruitment.constants.js");
const generatePermanentJobToken = (title) => {
    const baseSlug = (title || "job-opening")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "")
        .slice(0, 48) || "position";
    const randomSuffix = crypto_1.default.randomBytes(6).toString("hex");
    return `${baseSlug}-${randomSuffix}`;
};
exports.generatePermanentJobToken = generatePermanentJobToken;
const generateJobSlug = (title) => {
    return ((title || "job-opening")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "") || "position");
};
exports.generateJobSlug = generateJobSlug;
const CareerSchema = new mongoose_1.Schema({
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, trim: true, index: true },
    department: { type: String, required: true, trim: true, default: "Engineering" },
    location: { type: String, required: true, trim: true, default: "Remote / Hybrid" },
    type: {
        type: String,
        enum: ["Full-Time", "Part-Time", "Contract", "Remote"],
        default: "Full-Time",
    },
    employmentType: {
        type: String,
        enum: [...recruitment_constants_js_1.EMPLOYMENT_TYPES],
        default: "Full-Time",
    },
    workArrangement: {
        type: String,
        enum: [...recruitment_constants_js_1.WORK_ARRANGEMENTS],
        default: "Hybrid",
    },
    experienceLevel: { type: String, required: true, default: "1 - 3 Years" },
    experienceRequirement: { type: String, trim: true, default: "1 - 3 Years" },
    salaryRange: { type: String, default: "" },
    description: { type: String, required: true },
    requirements: [{ type: String }],
    requiredSkills: [{ type: String }],
    qualifications: [{ type: String }],
    responsibilities: [{ type: String }],
    openingsCount: { type: Number, min: 1, default: 1 },
    applicationDeadline: { type: Date, default: null },
    status: {
        type: String,
        enum: [...recruitment_constants_js_1.JOB_STATUSES],
        default: "draft",
        index: true,
    },
    isOpen: { type: Boolean, default: true },
    applicationToken: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    linkActive: { type: Boolean, default: true, index: true },
    linkExpiresAt: { type: Date, default: null },
    showDescriptionOnPublicForm: { type: Boolean, default: true },
    publishedFormVersion: { type: Number, default: 0 },
    createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
CareerSchema.pre("validate", function (next) {
    if (!this.slug && this.title) {
        this.slug = (0, exports.generateJobSlug)(this.title);
    }
    if (!this.applicationToken) {
        this.applicationToken = (0, exports.generatePermanentJobToken)(this.title || "position");
    }
    if (!this.experienceRequirement && this.experienceLevel) {
        this.experienceRequirement = this.experienceLevel;
    }
    if (this.experienceRequirement && !this.experienceLevel) {
        this.experienceLevel = this.experienceRequirement;
    }
    if (this.employmentType && !this.type) {
        this.type = (["Full-Time", "Part-Time", "Contract", "Remote"].includes(this.employmentType)
            ? this.employmentType
            : "Full-Time");
    }
    this.isOpen = this.status === "active";
    next();
});
exports.Career = mongoose_1.default.model("Career", CareerSchema);
exports.JobPosition = exports.Career;
