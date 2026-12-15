"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateFormConfigSchema = exports.formStepConfigSchema = exports.formFieldConfigSchema = exports.initiateRefundSchema = exports.addGuidanceSessionSchema = exports.addGuidanceResourceSchema = exports.updateGuidanceSchema = exports.contactCandidateSchema = exports.addInternalNoteSchema = exports.updateLeadFollowUpStatusSchema = exports.updateWorkflowStatusSchema = exports.assignEmployeeSchema = exports.dataDeletionRequestSchema = exports.recordPaymentFailureSchema = exports.verifyPaymentSchema = exports.createOrderSchema = exports.careerAssistanceDraftSchema = void 0;
exports.sanitizePlainText = sanitizePlainText;
exports.normalizeIndianPhone = normalizeIndianPhone;
const zod_1 = require("zod");
const career_assistance_constants_js_1 = require("../constants/career-assistance.constants.js");
/**
 * Strips potentially dangerous HTML/control characters while preserving clean text.
 */
function sanitizePlainText(input, maxLen = 2000) {
    if (typeof input !== "string")
        return "";
    return input
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        .replace(/[<>]/g, (ch) => (ch === "<" ? "&lt;" : "&gt;"))
        .trim()
        .slice(0, maxLen);
}
function normalizeIndianPhone(raw) {
    if (typeof raw !== "string")
        return "";
    const digits = raw.replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) {
        return digits.slice(2);
    }
    if (digits.length === 11 && digits.startsWith("0")) {
        return digits.slice(1);
    }
    return digits;
}
const indianMobileSchema = zod_1.z
    .string()
    .trim()
    .transform((val) => normalizeIndianPhone(val))
    .refine((digits) => /^[6-9]\d{9}$/.test(digits), {
    message: "Please enter a valid 10-digit Indian mobile number starting with 6-9.",
});
const optionalIndianMobileSchema = zod_1.z
    .string()
    .trim()
    .optional()
    .or(zod_1.z.literal(""))
    .transform((val) => (val ? normalizeIndianPhone(val) : ""))
    .refine((digits) => digits === "" || /^[6-9]\d{9}$/.test(digits), {
    message: "Please enter a valid 10-digit Indian WhatsApp number.",
});
const optionalHttpUrlSchema = zod_1.z
    .string()
    .trim()
    .optional()
    .or(zod_1.z.literal(""))
    .refine((val) => {
    if (!val)
        return true;
    try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    }
    catch {
        return false;
    }
}, "Please provide a valid URL starting with http:// or https://")
    .transform((val) => (val ? val.slice(0, 400) : ""));
const sanitizedStringArray = (maxItems = 30, itemLen = 80) => zod_1.z
    .array(zod_1.z.string().transform((s) => sanitizePlainText(s, itemLen)))
    .max(maxItems)
    .transform((arr) => Array.from(new Set(arr.filter(Boolean))))
    .default([]);
exports.careerAssistanceDraftSchema = zod_1.z.object({
    registrationId: zod_1.z.string().trim().optional(),
    accessToken: zod_1.z.string().trim().optional(),
    // Anti-spam honeypot (must stay blank)
    website: zod_1.z.string().max(0, "Spam detection triggered.").optional().or(zod_1.z.literal("")),
    // Anti-spam form start timestamp check (at least 2 seconds)
    formStartedAt: zod_1.z.number().optional(),
    // Section 1 – Personal Information
    fullName: zod_1.z
        .string()
        .trim()
        .min(2, "Full Name must be at least 2 characters.")
        .max(140)
        .transform((s) => sanitizePlainText(s, 140)),
    email: zod_1.z.string().trim().toLowerCase().email("Please enter a valid email address.").max(180),
    phone: indianMobileSchema,
    whatsapp: optionalIndianMobileSchema,
    city: zod_1.z
        .string()
        .trim()
        .max(100)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 100)),
    state: zod_1.z
        .string()
        .trim()
        .max(100)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 100)),
    // Section 2 – Education
    highestQualification: zod_1.z
        .string()
        .trim()
        .max(150)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 150)),
    collegeUniversity: zod_1.z
        .string()
        .trim()
        .max(200)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 200)),
    passingYear: zod_1.z
        .string()
        .trim()
        .max(20)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 20)),
    currentEducationStatus: zod_1.z
        .string()
        .trim()
        .max(100)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 100)),
    additionalCertifications: zod_1.z
        .string()
        .trim()
        .max(500)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 500)),
    // Section 3 – Career Information
    careerStatus: zod_1.z
        .enum(career_assistance_constants_js_1.CAREER_STATUS_OPTIONS)
        .optional()
        .default("Fresher"),
    desiredRole: zod_1.z
        .string()
        .trim()
        .max(150)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 150)),
    preferredIndustry: zod_1.z
        .string()
        .trim()
        .max(150)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 150)),
    experience: zod_1.z
        .string()
        .trim()
        .max(100)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 100)),
    currentEmploymentStatus: zod_1.z
        .string()
        .trim()
        .max(120)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 120)),
    // Legacy skills (removed from default UI, kept optional for backwards compatibility)
    technicalSkills: sanitizedStringArray(40, 80),
    programmingLanguages: sanitizedStringArray(30, 80),
    frameworksTechnologies: sanitizedStringArray(30, 80),
    nonTechnicalSkills: sanitizedStringArray(30, 80),
    relevantTools: sanitizedStringArray(30, 80),
    // Section 4 – Career Challenges
    careerChallenges: zod_1.z
        .array(zod_1.z.string().transform((s) => sanitizePlainText(s, 200)))
        .max(20)
        .default([]),
    careerProblemDescription: zod_1.z
        .string()
        .trim()
        .max(4000)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 4000)),
    expectedGuidance: zod_1.z
        .string()
        .trim()
        .max(2500)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 2500)),
    dynamicAnswers: zod_1.z.record(zod_1.z.any()).optional().default({}),
    lastCompletedStep: zod_1.z.number().int().min(1).max(20).optional().default(1),
    lastStepTitle: zod_1.z
        .string()
        .trim()
        .max(120)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 120)),
    isPartialDraft: zod_1.z.boolean().optional().default(true),
    // Section 6 – Links
    linkedinUrl: optionalHttpUrlSchema,
    githubUrl: optionalHttpUrlSchema,
    portfolioUrl: optionalHttpUrlSchema,
    // Section 7 – Consent (optional during intermediate draft saves, strictly enforced before order creation)
    consentRecords: zod_1.z
        .object({
        privacyPolicyAccepted: zod_1.z.boolean().default(false),
        termsAccepted: zod_1.z.boolean().default(false),
        programTermsAccepted: zod_1.z.boolean().default(false),
        refundPolicyAccepted: zod_1.z.boolean().default(false),
        contactConsentAccepted: zod_1.z.boolean().default(false),
    })
        .default({
        privacyPolicyAccepted: false,
        termsAccepted: false,
        programTermsAccepted: false,
        refundPolicyAccepted: false,
        contactConsentAccepted: false,
    }),
});
exports.createOrderSchema = zod_1.z.object({
    registrationId: zod_1.z.string().trim().min(1, "Registration ID is required."),
    accessToken: zod_1.z.string().trim().min(16, "Invalid registration access token."),
});
exports.verifyPaymentSchema = zod_1.z.object({
    registrationId: zod_1.z.string().trim().min(1, "Registration ID is required."),
    accessToken: zod_1.z.string().trim().min(16, "Invalid registration access token."),
    razorpay_order_id: zod_1.z.string().trim().min(1, "Razorpay order ID is required."),
    razorpay_payment_id: zod_1.z.string().trim().min(1, "Razorpay payment ID is required."),
    razorpay_signature: zod_1.z.string().trim().min(1, "Razorpay payment signature is required."),
});
exports.recordPaymentFailureSchema = zod_1.z.object({
    registrationId: zod_1.z.string().trim().min(1, "Registration ID is required."),
    accessToken: zod_1.z.string().trim().min(16, "Invalid registration access token."),
    razorpay_order_id: zod_1.z.string().trim().optional(),
    razorpay_payment_id: zod_1.z.string().trim().optional(),
    reason: zod_1.z.string().trim().max(500).optional(),
    status: zod_1.z.enum(["PAYMENT_FAILED", "PAYMENT_PENDING"]).optional(),
});
exports.dataDeletionRequestSchema = zod_1.z.object({
    registrationReference: zod_1.z.string().trim().min(4, "Registration reference is required.").max(64),
    email: zod_1.z.string().trim().toLowerCase().email("Valid email address is required."),
    reason: zod_1.z
        .string()
        .trim()
        .min(5, "Please provide a brief reason.")
        .max(1000)
        .transform((s) => sanitizePlainText(s, 1000)),
});
exports.assignEmployeeSchema = zod_1.z.object({
    employeeId: zod_1.z.string().trim().nullable(),
});
exports.updateWorkflowStatusSchema = zod_1.z.object({
    status: zod_1.z.enum(career_assistance_constants_js_1.VERIFIED_GUIDANCE_WORKFLOW_STATUSES),
    notes: zod_1.z
        .string()
        .trim()
        .max(1000)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 1000)),
});
exports.updateLeadFollowUpStatusSchema = zod_1.z.object({
    leadFollowUpStatus: zod_1.z.enum(career_assistance_constants_js_1.LEAD_FOLLOW_UP_STATUSES),
    notes: zod_1.z
        .string()
        .trim()
        .max(1000)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 1000)),
});
exports.addInternalNoteSchema = zod_1.z.object({
    note: zod_1.z
        .string()
        .trim()
        .min(2, "Note cannot be empty.")
        .max(2000)
        .transform((s) => sanitizePlainText(s, 2000)),
});
exports.contactCandidateSchema = zod_1.z.object({
    channel: zod_1.z.enum(["whatsapp", "email", "phone", "meeting"]),
    summary: zod_1.z
        .string()
        .trim()
        .min(2, "Contact summary is required.")
        .max(1500)
        .transform((s) => sanitizePlainText(s, 1500)),
    outcome: zod_1.z
        .string()
        .trim()
        .max(500)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 500)),
    nextFollowUpDate: zod_1.z.string().trim().optional().nullable(),
    emailSubject: zod_1.z
        .string()
        .trim()
        .max(200)
        .optional()
        .transform((s) => (s ? sanitizePlainText(s, 200) : undefined)),
    emailMessage: zod_1.z
        .string()
        .trim()
        .max(4000)
        .optional()
        .transform((s) => (s ? sanitizePlainText(s, 4000) : undefined)),
});
exports.updateGuidanceSchema = zod_1.z.object({
    candidateProblem: zod_1.z
        .string()
        .trim()
        .max(4000)
        .optional()
        .transform((s) => (s !== undefined ? sanitizePlainText(s, 4000) : undefined)),
    assessment: zod_1.z
        .string()
        .trim()
        .max(5000)
        .optional()
        .transform((s) => (s !== undefined ? sanitizePlainText(s, 5000) : undefined)),
    identifiedProblems: zod_1.z
        .array(zod_1.z.string().transform((s) => sanitizePlainText(s, 300)))
        .max(25)
        .optional(),
    identifiedWeaknesses: zod_1.z
        .array(zod_1.z.string().transform((s) => sanitizePlainText(s, 300)))
        .max(25)
        .optional(),
    recommendations: zod_1.z
        .array(zod_1.z.string().transform((s) => sanitizePlainText(s, 500)))
        .max(30)
        .optional(),
    guidancePlan: zod_1.z
        .string()
        .trim()
        .max(5000)
        .optional()
        .transform((s) => (s !== undefined ? sanitizePlainText(s, 5000) : undefined)),
    guidanceNotes: zod_1.z
        .string()
        .trim()
        .max(5000)
        .optional()
        .transform((s) => (s !== undefined ? sanitizePlainText(s, 5000) : undefined)),
    progress: zod_1.z.number().min(0).max(100).optional(),
    completionStatus: zod_1.z.enum(["not_started", "in_progress", "completed"]).optional(),
});
exports.addGuidanceResourceSchema = zod_1.z.object({
    title: zod_1.z
        .string()
        .trim()
        .min(2, "Resource title is required.")
        .max(200)
        .transform((s) => sanitizePlainText(s, 200)),
    url: optionalHttpUrlSchema,
    category: zod_1.z
        .string()
        .trim()
        .max(80)
        .optional()
        .default("Guide")
        .transform((s) => sanitizePlainText(s, 80)),
    notes: zod_1.z
        .string()
        .trim()
        .max(1000)
        .optional()
        .default("")
        .transform((s) => sanitizePlainText(s, 1000)),
});
exports.addGuidanceSessionSchema = zod_1.z.object({
    sessionDate: zod_1.z.string().trim().min(1, "Session date is required."),
    mode: zod_1.z.enum(["video_call", "phone_call", "whatsapp", "email_review"]).default("video_call"),
    summary: zod_1.z
        .string()
        .trim()
        .min(5, "Session summary is required.")
        .max(2000)
        .transform((s) => sanitizePlainText(s, 2000)),
    outcome: zod_1.z
        .string()
        .trim()
        .min(2, "Session outcome is required.")
        .max(1500)
        .transform((s) => sanitizePlainText(s, 1500)),
    nextFollowUpDate: zod_1.z.string().trim().optional().nullable(),
});
exports.initiateRefundSchema = zod_1.z.object({
    reason: zod_1.z
        .string()
        .trim()
        .min(3, "Refund reason is required.")
        .max(500)
        .transform((s) => sanitizePlainText(s, 500)),
    processViaRazorpay: zod_1.z.boolean().default(true),
    markOnlyIfManual: zod_1.z.boolean().default(false),
});
exports.formFieldConfigSchema = zod_1.z.object({
    fieldKey: zod_1.z
        .string()
        .trim()
        .min(2)
        .max(64)
        .regex(/^[a-zA-Z0-9_]+$/, "Field key must be alphanumeric/underscore."),
    label: zod_1.z.string().trim().min(1).max(200).transform((s) => sanitizePlainText(s, 200)),
    placeholder: zod_1.z.string().trim().max(200).optional().default("").transform((s) => sanitizePlainText(s, 200)),
    helperText: zod_1.z.string().trim().max(300).optional().default("").transform((s) => sanitizePlainText(s, 300)),
    type: zod_1.z.enum(["text", "email", "phone", "select", "pills", "multi_select", "textarea", "url", "file_upload"]),
    required: zod_1.z.boolean().default(false),
    enabled: zod_1.z.boolean().default(true),
    isSystemCore: zod_1.z.boolean().optional().default(false),
    allowOther: zod_1.z.boolean().optional().default(false),
    options: zod_1.z.array(zod_1.z.string().trim().max(150).transform((s) => sanitizePlainText(s, 150))).max(80).default([]),
    order: zod_1.z.number().int().min(0).default(0),
});
exports.formStepConfigSchema = zod_1.z.object({
    stepId: zod_1.z
        .string()
        .trim()
        .min(2)
        .max(64)
        .regex(/^[a-zA-Z0-9_-]+$/, "Step ID must be alphanumeric/underscore/hyphen."),
    title: zod_1.z.string().trim().min(1).max(120).transform((s) => sanitizePlainText(s, 120)),
    subtitle: zod_1.z.string().trim().max(250).optional().default("").transform((s) => sanitizePlainText(s, 250)),
    enabled: zod_1.z.boolean().default(true),
    order: zod_1.z.number().int().min(0).default(0),
    fields: zod_1.z.array(exports.formFieldConfigSchema).min(1, "Each step must contain at least one field.").max(30),
});
exports.updateFormConfigSchema = zod_1.z.object({
    steps: zod_1.z.array(exports.formStepConfigSchema).min(1, "At least one step is required.").max(15),
});
