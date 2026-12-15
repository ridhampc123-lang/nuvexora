import { z } from "zod";
import {
  CAREER_STATUS_OPTIONS,
  LEAD_FOLLOW_UP_STATUSES,
  VERIFIED_GUIDANCE_WORKFLOW_STATUSES,
} from "../constants/career-assistance.constants.js";

/**
 * Strips potentially dangerous HTML/control characters while preserving clean text.
 */
export function sanitizePlainText(input: unknown, maxLen = 2000): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, (ch) => (ch === "<" ? "&lt;" : "&gt;"))
    .trim()
    .slice(0, maxLen);
}

export function normalizeIndianPhone(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

const indianMobileSchema = z
  .string()
  .trim()
  .transform((val) => normalizeIndianPhone(val))
  .refine((digits) => /^[6-9]\d{9}$/.test(digits), {
    message: "Please enter a valid 10-digit Indian mobile number starting with 6-9.",
  });

const optionalIndianMobileSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .transform((val) => (val ? normalizeIndianPhone(val) : ""))
  .refine((digits) => digits === "" || /^[6-9]\d{9}$/.test(digits), {
    message: "Please enter a valid 10-digit Indian WhatsApp number.",
  });

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "Please provide a valid URL starting with http:// or https://")
  .transform((val) => (val ? val.slice(0, 400) : ""));

const sanitizedStringArray = (maxItems = 30, itemLen = 80) =>
  z
    .array(z.string().transform((s) => sanitizePlainText(s, itemLen)))
    .max(maxItems)
    .transform((arr) => Array.from(new Set(arr.filter(Boolean))))
    .default([]);

export const careerAssistanceDraftSchema = z.object({
  registrationId: z.string().trim().optional(),
  accessToken: z.string().trim().optional(),
  // Anti-spam honeypot (must stay blank)
  website: z.string().max(0, "Spam detection triggered.").optional().or(z.literal("")),
  // Anti-spam form start timestamp check (at least 2 seconds)
  formStartedAt: z.number().optional(),

  // Section 1 – Personal Information
  fullName: z
    .string()
    .trim()
    .min(2, "Full Name must be at least 2 characters.")
    .max(140)
    .transform((s) => sanitizePlainText(s, 140)),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(180),
  phone: indianMobileSchema,
  whatsapp: optionalIndianMobileSchema,
  city: z
    .string()
    .trim()
    .max(100)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 100)),
  state: z
    .string()
    .trim()
    .max(100)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 100)),

  // Section 2 – Education
  highestQualification: z
    .string()
    .trim()
    .max(150)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 150)),
  collegeUniversity: z
    .string()
    .trim()
    .max(200)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 200)),
  passingYear: z
    .string()
    .trim()
    .max(20)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 20)),
  currentEducationStatus: z
    .string()
    .trim()
    .max(100)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 100)),
  additionalCertifications: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 500)),

  // Section 3 – Career Information
  careerStatus: z
    .enum(CAREER_STATUS_OPTIONS)
    .optional()
    .default("Fresher"),
  desiredRole: z
    .string()
    .trim()
    .max(150)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 150)),
  preferredIndustry: z
    .string()
    .trim()
    .max(150)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 150)),
  experience: z
    .string()
    .trim()
    .max(100)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 100)),
  currentEmploymentStatus: z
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
  careerChallenges: z
    .array(z.string().transform((s) => sanitizePlainText(s, 200)))
    .max(20)
    .default([]),
  careerProblemDescription: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 4000)),
  expectedGuidance: z
    .string()
    .trim()
    .max(2500)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 2500)),
  dynamicAnswers: z.record(z.any()).optional().default({}),
  lastCompletedStep: z.number().int().min(1).max(20).optional().default(1),
  lastStepTitle: z
    .string()
    .trim()
    .max(120)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 120)),
  isPartialDraft: z.boolean().optional().default(true),

  // Section 6 – Links
  linkedinUrl: optionalHttpUrlSchema,
  githubUrl: optionalHttpUrlSchema,
  portfolioUrl: optionalHttpUrlSchema,

  // Section 7 – Consent (optional during intermediate draft saves, strictly enforced before order creation)
  consentRecords: z
    .object({
      privacyPolicyAccepted: z.boolean().default(false),
      termsAccepted: z.boolean().default(false),
      programTermsAccepted: z.boolean().default(false),
      refundPolicyAccepted: z.boolean().default(false),
      contactConsentAccepted: z.boolean().default(false),
    })
    .default({
      privacyPolicyAccepted: false,
      termsAccepted: false,
      programTermsAccepted: false,
      refundPolicyAccepted: false,
      contactConsentAccepted: false,
    }),
});

export const createOrderSchema = z.object({
  registrationId: z.string().trim().min(1, "Registration ID is required."),
  accessToken: z.string().trim().min(16, "Invalid registration access token."),
});

export const verifyPaymentSchema = z.object({
  registrationId: z.string().trim().min(1, "Registration ID is required."),
  accessToken: z.string().trim().min(16, "Invalid registration access token."),
  razorpay_order_id: z.string().trim().min(1, "Razorpay order ID is required."),
  razorpay_payment_id: z.string().trim().min(1, "Razorpay payment ID is required."),
  razorpay_signature: z.string().trim().min(1, "Razorpay payment signature is required."),
});

export const recordPaymentFailureSchema = z.object({
  registrationId: z.string().trim().min(1, "Registration ID is required."),
  accessToken: z.string().trim().min(16, "Invalid registration access token."),
  razorpay_order_id: z.string().trim().optional(),
  razorpay_payment_id: z.string().trim().optional(),
  reason: z.string().trim().max(500).optional(),
  status: z.enum(["PAYMENT_FAILED", "PAYMENT_PENDING"]).optional(),
});

export const dataDeletionRequestSchema = z.object({
  registrationReference: z.string().trim().min(4, "Registration reference is required.").max(64),
  email: z.string().trim().toLowerCase().email("Valid email address is required."),
  reason: z
    .string()
    .trim()
    .min(5, "Please provide a brief reason.")
    .max(1000)
    .transform((s) => sanitizePlainText(s, 1000)),
});

export const assignEmployeeSchema = z.object({
  employeeId: z.string().trim().nullable(),
});

export const updateWorkflowStatusSchema = z.object({
  status: z.enum(VERIFIED_GUIDANCE_WORKFLOW_STATUSES),
  notes: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 1000)),
});

export const updateLeadFollowUpStatusSchema = z.object({
  leadFollowUpStatus: z.enum(LEAD_FOLLOW_UP_STATUSES),
  notes: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 1000)),
});

export const addInternalNoteSchema = z.object({
  note: z
    .string()
    .trim()
    .min(2, "Note cannot be empty.")
    .max(2000)
    .transform((s) => sanitizePlainText(s, 2000)),
});

export const contactCandidateSchema = z.object({
  channel: z.enum(["whatsapp", "email", "phone", "meeting"]),
  summary: z
    .string()
    .trim()
    .min(2, "Contact summary is required.")
    .max(1500)
    .transform((s) => sanitizePlainText(s, 1500)),
  outcome: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 500)),
  nextFollowUpDate: z.string().trim().optional().nullable(),
  emailSubject: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((s) => (s ? sanitizePlainText(s, 200) : undefined)),
  emailMessage: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .transform((s) => (s ? sanitizePlainText(s, 4000) : undefined)),
});

export const updateGuidanceSchema = z.object({
  candidateProblem: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .transform((s) => (s !== undefined ? sanitizePlainText(s, 4000) : undefined)),
  assessment: z
    .string()
    .trim()
    .max(5000)
    .optional()
    .transform((s) => (s !== undefined ? sanitizePlainText(s, 5000) : undefined)),
  identifiedProblems: z
    .array(z.string().transform((s) => sanitizePlainText(s, 300)))
    .max(25)
    .optional(),
  identifiedWeaknesses: z
    .array(z.string().transform((s) => sanitizePlainText(s, 300)))
    .max(25)
    .optional(),
  recommendations: z
    .array(z.string().transform((s) => sanitizePlainText(s, 500)))
    .max(30)
    .optional(),
  guidancePlan: z
    .string()
    .trim()
    .max(5000)
    .optional()
    .transform((s) => (s !== undefined ? sanitizePlainText(s, 5000) : undefined)),
  guidanceNotes: z
    .string()
    .trim()
    .max(5000)
    .optional()
    .transform((s) => (s !== undefined ? sanitizePlainText(s, 5000) : undefined)),
  progress: z.number().min(0).max(100).optional(),
  completionStatus: z.enum(["not_started", "in_progress", "completed"]).optional(),
});

export const addGuidanceResourceSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Resource title is required.")
    .max(200)
    .transform((s) => sanitizePlainText(s, 200)),
  url: optionalHttpUrlSchema,
  category: z
    .string()
    .trim()
    .max(80)
    .optional()
    .default("Guide")
    .transform((s) => sanitizePlainText(s, 80)),
  notes: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .default("")
    .transform((s) => sanitizePlainText(s, 1000)),
});

export const addGuidanceSessionSchema = z.object({
  sessionDate: z.string().trim().min(1, "Session date is required."),
  mode: z.enum(["video_call", "phone_call", "whatsapp", "email_review"]).default("video_call"),
  summary: z
    .string()
    .trim()
    .min(5, "Session summary is required.")
    .max(2000)
    .transform((s) => sanitizePlainText(s, 2000)),
  outcome: z
    .string()
    .trim()
    .min(2, "Session outcome is required.")
    .max(1500)
    .transform((s) => sanitizePlainText(s, 1500)),
  nextFollowUpDate: z.string().trim().optional().nullable(),
});

export const initiateRefundSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Refund reason is required.")
    .max(500)
    .transform((s) => sanitizePlainText(s, 500)),
  processViaRazorpay: z.boolean().default(true),
  markOnlyIfManual: z.boolean().default(false),
});

export const formFieldConfigSchema = z.object({
  fieldKey: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-zA-Z0-9_]+$/, "Field key must be alphanumeric/underscore."),
  label: z.string().trim().min(1).max(200).transform((s) => sanitizePlainText(s, 200)),
  placeholder: z.string().trim().max(200).optional().default("").transform((s) => sanitizePlainText(s, 200)),
  helperText: z.string().trim().max(300).optional().default("").transform((s) => sanitizePlainText(s, 300)),
  type: z.enum(["text", "email", "phone", "select", "pills", "multi_select", "textarea", "url", "file_upload"]),
  required: z.boolean().default(false),
  enabled: z.boolean().default(true),
  isSystemCore: z.boolean().optional().default(false),
  allowOther: z.boolean().optional().default(false),
  options: z.array(z.string().trim().max(150).transform((s) => sanitizePlainText(s, 150))).max(80).default([]),
  order: z.number().int().min(0).default(0),
});

export const formStepConfigSchema = z.object({
  stepId: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "Step ID must be alphanumeric/underscore/hyphen."),
  title: z.string().trim().min(1).max(120).transform((s) => sanitizePlainText(s, 120)),
  subtitle: z.string().trim().max(250).optional().default("").transform((s) => sanitizePlainText(s, 250)),
  enabled: z.boolean().default(true),
  order: z.number().int().min(0).default(0),
  fields: z.array(formFieldConfigSchema).min(1, "Each step must contain at least one field.").max(30),
});

export const updateFormConfigSchema = z.object({
  steps: z.array(formStepConfigSchema).min(1, "At least one step is required.").max(15),
});
