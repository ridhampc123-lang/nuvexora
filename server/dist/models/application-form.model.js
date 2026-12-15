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
exports.ApplicationForm = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const recruitment_constants_js_1 = require("../constants/recruitment.constants.js");
const FieldValidationSchema = new mongoose_1.Schema({
    minLength: { type: Number },
    maxLength: { type: Number },
    min: { type: Number },
    max: { type: Number },
    pattern: { type: String },
    allowedFileTypes: [{ type: String }],
    maxFileSizeMB: { type: Number, default: 10 },
}, { _id: false });
const FormFieldSchema = new mongoose_1.Schema({
    fieldId: { type: String, required: true, trim: true },
    standardKey: { type: String, trim: true },
    label: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    placeholder: { type: String, trim: true, maxlength: 300, default: "" },
    type: { type: String, enum: [...recruitment_constants_js_1.FORM_FIELD_TYPES], required: true },
    required: { type: Boolean, default: false },
    enabled: { type: Boolean, default: true },
    order: { type: Number, required: true, default: 0 },
    section: { type: String, enum: [...recruitment_constants_js_1.PROFILE_SECTIONS], default: "job_specific" },
    options: [{ type: String, trim: true }],
    validation: { type: FieldValidationSchema, default: undefined },
}, { _id: false });
const ApplicationFormSchema = new mongoose_1.Schema({
    jobId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Career", required: true, index: true },
    version: { type: Number, required: true, default: 1 },
    fields: { type: [FormFieldSchema], default: [] },
    published: { type: Boolean, default: false, index: true },
    isDraft: { type: Boolean, default: true, index: true },
    publishedAt: { type: Date, default: null },
    createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
ApplicationFormSchema.index({ jobId: 1, version: 1 }, { unique: true });
ApplicationFormSchema.index({ jobId: 1, published: 1, version: -1 });
exports.ApplicationForm = mongoose_1.default.model("ApplicationForm", ApplicationFormSchema);
