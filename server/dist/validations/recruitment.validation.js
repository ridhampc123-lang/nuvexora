"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateCandidateSubmission = exports.createApplicationNoteSchema = exports.updateApplicationStatusSchema = exports.saveApplicationFormSchema = exports.formFieldSchema = exports.updateJobLinkSchema = exports.updateJobPositionSchema = exports.createJobPositionSchema = void 0;
const zod_1 = require("zod");
const recruitment_constants_js_1 = require("../constants/recruitment.constants.js");
const recruitment_storage_helper_js_1 = require("../helpers/recruitment-storage.helper.js");
const optionalDateSchema = zod_1.z
    .union([zod_1.z.string(), zod_1.z.date(), zod_1.z.null()])
    .optional()
    .transform((val) => {
    if (!val)
        return null;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
});
exports.createJobPositionSchema = zod_1.z.object({
    body: zod_1.z.object({
        title: zod_1.z.string().trim().min(2, "Job title must be at least 2 characters").max(180),
        department: zod_1.z.string().trim().min(2, "Department is required").max(100),
        description: zod_1.z.string().trim().min(10, "Job description must be at least 10 characters").max(15000),
        responsibilities: zod_1.z.array(zod_1.z.string().trim().max(500)).optional().default([]),
        requiredSkills: zod_1.z.array(zod_1.z.string().trim().max(120)).optional().default([]),
        requirements: zod_1.z.array(zod_1.z.string().trim().max(500)).optional().default([]),
        qualifications: zod_1.z.array(zod_1.z.string().trim().max(300)).optional().default([]),
        experienceRequirement: zod_1.z.string().trim().max(120).optional().default("1 - 3 Years"),
        employmentType: zod_1.z.enum(recruitment_constants_js_1.EMPLOYMENT_TYPES).optional().default("Full-Time"),
        workArrangement: zod_1.z.enum(recruitment_constants_js_1.WORK_ARRANGEMENTS).optional().default("Hybrid"),
        location: zod_1.z.string().trim().min(2, "Location is required").max(160),
        salaryRange: zod_1.z.string().trim().max(120).optional().default(""),
        openingsCount: zod_1.z.coerce.number().int().min(1).max(500).optional().default(1),
        applicationDeadline: optionalDateSchema,
        linkExpiresAt: optionalDateSchema,
        status: zod_1.z.enum(recruitment_constants_js_1.JOB_STATUSES).optional().default("draft"),
        linkActive: zod_1.z.boolean().optional().default(true),
        showDescriptionOnPublicForm: zod_1.z.boolean().optional().default(true),
        templateKey: zod_1.z.string().trim().optional(),
    }),
});
exports.updateJobPositionSchema = zod_1.z.object({
    body: zod_1.z.object({
        title: zod_1.z.string().trim().min(2).max(180).optional(),
        department: zod_1.z.string().trim().min(2).max(100).optional(),
        description: zod_1.z.string().trim().min(10).max(15000).optional(),
        responsibilities: zod_1.z.array(zod_1.z.string().trim().max(500)).optional(),
        requiredSkills: zod_1.z.array(zod_1.z.string().trim().max(120)).optional(),
        requirements: zod_1.z.array(zod_1.z.string().trim().max(500)).optional(),
        qualifications: zod_1.z.array(zod_1.z.string().trim().max(300)).optional(),
        experienceRequirement: zod_1.z.string().trim().max(120).optional(),
        employmentType: zod_1.z.enum(recruitment_constants_js_1.EMPLOYMENT_TYPES).optional(),
        workArrangement: zod_1.z.enum(recruitment_constants_js_1.WORK_ARRANGEMENTS).optional(),
        location: zod_1.z.string().trim().min(2).max(160).optional(),
        salaryRange: zod_1.z.string().trim().max(120).optional(),
        openingsCount: zod_1.z.coerce.number().int().min(1).max(500).optional(),
        applicationDeadline: optionalDateSchema,
        linkExpiresAt: optionalDateSchema,
        status: zod_1.z.enum(recruitment_constants_js_1.JOB_STATUSES).optional(),
        linkActive: zod_1.z.boolean().optional(),
        showDescriptionOnPublicForm: zod_1.z.boolean().optional(),
    }),
});
exports.updateJobLinkSchema = zod_1.z.object({
    body: zod_1.z.object({
        linkActive: zod_1.z.boolean().optional(),
        status: zod_1.z.enum(recruitment_constants_js_1.JOB_STATUSES).optional(),
        applicationDeadline: optionalDateSchema,
        linkExpiresAt: optionalDateSchema,
        showDescriptionOnPublicForm: zod_1.z.boolean().optional(),
        regenerateToken: zod_1.z.boolean().optional(),
    }),
});
const formFieldValidationSchema = zod_1.z
    .object({
    minLength: zod_1.z.coerce.number().int().min(0).max(10000).optional(),
    maxLength: zod_1.z.coerce.number().int().min(1).max(20000).optional(),
    min: zod_1.z.coerce.number().optional(),
    max: zod_1.z.coerce.number().optional(),
    pattern: zod_1.z.string().max(250).optional(),
    allowedFileTypes: zod_1.z.array(zod_1.z.string().trim().max(20)).optional(),
    maxFileSizeMB: zod_1.z.coerce.number().min(1).max(15).optional(),
})
    .optional();
exports.formFieldSchema = zod_1.z.object({
    fieldId: zod_1.z.string().trim().min(1).max(120),
    standardKey: zod_1.z.string().trim().max(80).optional(),
    label: zod_1.z.string().trim().min(1, "Question title is required").max(300),
    description: zod_1.z.string().trim().max(1000).optional().default(""),
    placeholder: zod_1.z.string().trim().max(300).optional().default(""),
    type: zod_1.z.enum(recruitment_constants_js_1.FORM_FIELD_TYPES),
    required: zod_1.z.boolean().default(false),
    enabled: zod_1.z.boolean().default(true),
    order: zod_1.z.coerce.number().int().min(0).default(0),
    section: zod_1.z.enum(recruitment_constants_js_1.PROFILE_SECTIONS).default("job_specific"),
    options: zod_1.z.array(zod_1.z.string().trim().min(1).max(200)).optional().default([]),
    validation: formFieldValidationSchema,
});
exports.saveApplicationFormSchema = zod_1.z.object({
    body: zod_1.z.object({
        fields: zod_1.z.array(exports.formFieldSchema).max(100, "Maximum 100 questions per form"),
        activateJob: zod_1.z.boolean().optional(),
    }),
});
exports.updateApplicationStatusSchema = zod_1.z.object({
    body: zod_1.z.object({
        status: zod_1.z.enum(recruitment_constants_js_1.APPLICATION_STATUSES),
        reason: zod_1.z.string().trim().max(500).optional().default(""),
    }),
});
exports.createApplicationNoteSchema = zod_1.z.object({
    body: zod_1.z.object({
        note: zod_1.z.string().trim().min(1, "Note cannot be empty").max(4000),
    }),
});
const sanitizePlainText = (val) => {
    if (val === null || val === undefined)
        return "";
    return String(val).replace(/\0/g, "").trim();
};
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+\d\s().-]{7,25}$/;
const validateCandidateSubmission = (formFields, rawAnswers, filesByFieldId) => {
    const errors = [];
    const sanitizedAnswers = [];
    const validatedFiles = [];
    const candidateInformation = {
        fullName: "",
        email: "",
        phone: "",
        location: "",
        qualification: "",
        experience: "",
    };
    const enabledFields = [...formFields]
        .filter((f) => f.enabled !== false)
        .sort((a, b) => a.order - b.order);
    for (const field of enabledFields) {
        const isFileField = field.type === "file_upload" || field.type === "resume_upload";
        if (isFileField) {
            const uploadedFile = filesByFieldId.get(field.fieldId);
            if (!uploadedFile) {
                if (field.required) {
                    errors.push({
                        fieldId: field.fieldId,
                        label: field.label,
                        message: `${field.label} is required.`,
                    });
                }
                continue;
            }
            try {
                const verified = (0, recruitment_storage_helper_js_1.validateUploadedRecruitmentFile)(uploadedFile, field);
                validatedFiles.push({
                    field,
                    file: uploadedFile,
                    ext: verified.ext,
                    mimeType: verified.mimeType,
                });
                sanitizedAnswers.push({
                    fieldId: field.fieldId,
                    standardKey: field.standardKey,
                    label: field.label,
                    type: field.type,
                    section: field.section || "documents",
                    value: uploadedFile.originalname,
                });
            }
            catch (err) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: err?.message || `Invalid file for ${field.label}.`,
                });
            }
            continue;
        }
        const rawVal = rawAnswers?.[field.fieldId];
        // Multiple choice expects array
        if (field.type === "multiple_choice") {
            const arr = Array.isArray(rawVal)
                ? rawVal.map((v) => sanitizePlainText(v)).filter(Boolean)
                : typeof rawVal === "string" && rawVal.trim()
                    ? [sanitizePlainText(rawVal)]
                    : [];
            if (field.required && arr.length === 0) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `Please select at least one option for "${field.label}".`,
                });
                continue;
            }
            if (arr.length > 0 && Array.isArray(field.options) && field.options.length > 0) {
                const invalidOpt = arr.find((item) => !field.options.includes(item));
                if (invalidOpt) {
                    errors.push({
                        fieldId: field.fieldId,
                        label: field.label,
                        message: `Invalid selection "${invalidOpt}" for "${field.label}".`,
                    });
                    continue;
                }
            }
            sanitizedAnswers.push({
                fieldId: field.fieldId,
                standardKey: field.standardKey,
                label: field.label,
                type: field.type,
                section: field.section || "job_specific",
                value: arr,
            });
            continue;
        }
        const strVal = sanitizePlainText(rawVal);
        if (field.required && !strVal) {
            errors.push({
                fieldId: field.fieldId,
                label: field.label,
                message: `${field.label} is required.`,
            });
            continue;
        }
        if (!strVal) {
            sanitizedAnswers.push({
                fieldId: field.fieldId,
                standardKey: field.standardKey,
                label: field.label,
                type: field.type,
                section: field.section || "job_specific",
                value: "",
            });
            continue;
        }
        // Type-specific validation
        if (field.type === "email") {
            if (!EMAIL_REGEX.test(strVal)) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `Please enter a valid email address for "${field.label}".`,
                });
                continue;
            }
        }
        else if (field.type === "phone") {
            const digitsOnly = strVal.replace(/\D/g, "");
            if (!PHONE_REGEX.test(strVal) || digitsOnly.length < 7 || digitsOnly.length > 15) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `Please enter a valid phone number for "${field.label}".`,
                });
                continue;
            }
        }
        else if (field.type === "number") {
            const numVal = Number(strVal);
            if (Number.isNaN(numVal) || !Number.isFinite(numVal)) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `"${field.label}" must be a valid number.`,
                });
                continue;
            }
            if (field.validation?.min !== undefined && numVal < field.validation.min) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `"${field.label}" must be at least ${field.validation.min}.`,
                });
                continue;
            }
            if (field.validation?.max !== undefined && numVal > field.validation.max) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `"${field.label}" must be at most ${field.validation.max}.`,
                });
                continue;
            }
        }
        else if (field.type === "url") {
            try {
                const parsed = new URL(strVal);
                if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
                    throw new Error("Invalid protocol");
                }
            }
            catch {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `Please enter a valid http/https URL for "${field.label}".`,
                });
                continue;
            }
        }
        else if (field.type === "date") {
            const d = new Date(strVal);
            if (Number.isNaN(d.getTime())) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `Please enter a valid date for "${field.label}".`,
                });
                continue;
            }
        }
        else if (field.type === "yes_no") {
            if (!["Yes", "No"].includes(strVal)) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `"${field.label}" must be Yes or No.`,
                });
                continue;
            }
        }
        else if (field.type === "single_choice" ||
            field.type === "dropdown" ||
            field.type === "experience_select") {
            if (Array.isArray(field.options) && field.options.length > 0 && !field.options.includes(strVal)) {
                errors.push({
                    fieldId: field.fieldId,
                    label: field.label,
                    message: `Invalid selection for "${field.label}".`,
                });
                continue;
            }
        }
        // String length & pattern validation
        if (field.validation?.minLength && strVal.length < field.validation.minLength) {
            errors.push({
                fieldId: field.fieldId,
                label: field.label,
                message: `"${field.label}" must be at least ${field.validation.minLength} characters.`,
            });
            continue;
        }
        if (field.validation?.maxLength && strVal.length > field.validation.maxLength) {
            errors.push({
                fieldId: field.fieldId,
                label: field.label,
                message: `"${field.label}" must not exceed ${field.validation.maxLength} characters.`,
            });
            continue;
        }
        if (field.validation?.pattern) {
            try {
                const regex = new RegExp(field.validation.pattern);
                if (!regex.test(strVal)) {
                    errors.push({
                        fieldId: field.fieldId,
                        label: field.label,
                        message: `"${field.label}" does not match the required format.`,
                    });
                    continue;
                }
            }
            catch {
                // Ignore malformed admin regex safely
            }
        }
        // Populate summary candidateInformation fields cleanly
        const lowerLabel = field.label.toLowerCase();
        if (field.standardKey === "fullName" || (!candidateInformation.fullName && lowerLabel.includes("full name"))) {
            candidateInformation.fullName = strVal;
        }
        else if (field.standardKey === "email" || (!candidateInformation.email && field.type === "email")) {
            candidateInformation.email = strVal.toLowerCase();
        }
        else if (field.standardKey === "phone" || (!candidateInformation.phone && field.type === "phone")) {
            candidateInformation.phone = strVal;
        }
        else if (field.standardKey === "location" || (!candidateInformation.location && lowerLabel.includes("location"))) {
            candidateInformation.location = strVal;
        }
        else if (field.standardKey === "qualification" ||
            (!candidateInformation.qualification && lowerLabel.includes("qualification"))) {
            candidateInformation.qualification = strVal;
        }
        else if (field.standardKey === "totalExperience" ||
            field.standardKey === "relevantExperience" ||
            (!candidateInformation.experience &&
                (field.type === "experience_select" || lowerLabel.includes("experience")))) {
            if (!candidateInformation.experience) {
                candidateInformation.experience = strVal;
            }
        }
        sanitizedAnswers.push({
            fieldId: field.fieldId,
            standardKey: field.standardKey,
            label: field.label,
            type: field.type,
            section: field.section || "job_specific",
            value: field.type === "number" ? Number(strVal) : strVal,
        });
    }
    if (!candidateInformation.fullName) {
        const firstText = sanitizedAnswers.find((a) => a.type === "short_text" && typeof a.value === "string" && a.value.length > 0);
        candidateInformation.fullName = firstText ? String(firstText.value) : "Candidate";
    }
    return {
        errors,
        sanitizedAnswers,
        candidateInformation,
        validatedFiles,
    };
};
exports.validateCandidateSubmission = validateCandidateSubmission;
