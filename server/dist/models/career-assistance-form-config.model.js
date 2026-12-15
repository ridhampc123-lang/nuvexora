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
exports.CareerAssistanceFormConfig = void 0;
exports.getActiveCareerAssistanceFormConfig = getActiveCareerAssistanceFormConfig;
const mongoose_1 = __importStar(require("mongoose"));
const career_assistance_form_defaults_js_1 = require("../constants/career-assistance-form-defaults.js");
const FormFieldSchema = new mongoose_1.Schema({
    fieldKey: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    placeholder: { type: String, trim: true, default: "" },
    helperText: { type: String, trim: true, default: "" },
    type: {
        type: String,
        enum: ["text", "email", "phone", "select", "pills", "multi_select", "textarea", "url", "file_upload"],
        required: true,
    },
    required: { type: Boolean, default: false },
    enabled: { type: Boolean, default: true },
    isSystemCore: { type: Boolean, default: false },
    allowOther: { type: Boolean, default: false },
    options: [{ type: String, trim: true }],
    order: { type: Number, default: 0 },
}, { _id: false });
const FormStepSchema = new mongoose_1.Schema({
    stepId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true, default: "" },
    enabled: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    fields: [FormFieldSchema],
}, { _id: false });
const CareerAssistanceFormConfigSchema = new mongoose_1.Schema({
    configKey: { type: String, required: true, unique: true, default: "default" },
    steps: {
        type: [FormStepSchema],
        default: career_assistance_form_defaults_js_1.DEFAULT_CAREER_ASSISTANCE_STEPS,
    },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true });
exports.CareerAssistanceFormConfig = mongoose_1.default.model("CareerAssistanceFormConfig", CareerAssistanceFormConfigSchema);
async function getActiveCareerAssistanceFormConfig() {
    let doc = await exports.CareerAssistanceFormConfig.findOne({ configKey: "default" });
    if (!doc) {
        doc = await exports.CareerAssistanceFormConfig.create({
            configKey: "default",
            steps: career_assistance_form_defaults_js_1.DEFAULT_CAREER_ASSISTANCE_STEPS,
        });
    }
    return doc;
}
