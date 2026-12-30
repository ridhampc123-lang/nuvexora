import { z } from "zod";

const indianMobileRegex = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;

export const certificateApplySchema = z.object({
  fullName: z.string().trim().min(2, "Full legal name is required").max(120),
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  mobile: z
    .string()
    .trim()
    .regex(indianMobileRegex, "Valid 10-digit Indian mobile number is required"),
  serviceId: z.string().trim().min(12, "Certificate service is required"),
  durationLabel: z.string().trim().min(1, "Duration is required"),
  certificateFormat: z.enum(["digital", "digital_and_hardcopy"]).default("digital"),
  relevantStartDate: z.string().optional().or(z.literal("")),
  relevantEndDate: z.string().optional().or(z.literal("")),
  achievementDetails: z.string().trim().max(1000).optional().or(z.literal("")),
  customFields: z.record(z.any()).optional().default({}),
  termsAccepted: z.boolean().refine((v) => v === true, {
    message: "You must accept the applicable Terms and Conditions",
  }),
  termsVersionId: z.string().optional(),
});

export const certificateCreateOrderSchema = z.object({
  applicationId: z.string().trim().min(12, "Application ID is required"),
});

export const certificateVerifyPaymentSchema = z.object({
  applicationId: z.string().trim().min(12),
  razorpayOrderId: z.string().trim().min(5),
  razorpayPaymentId: z.string().trim().min(5),
  razorpaySignature: z.string().trim().min(10),
});

export const certificatePaymentFailedSchema = z.object({
  applicationId: z.string().trim().min(12),
  razorpayOrderId: z.string().trim().optional(),
  razorpayPaymentId: z.string().trim().optional(),
  reason: z.string().trim().max(300).optional(),
  status: z.enum(["failed", "cancelled"]).default("failed"),
});

export const guestLookupSchema = z.object({
  applicationReference: z.string().trim().min(6),
  guestAccessToken: z.string().trim().min(16),
});

export const correctionRequestSchema = z.object({
  certificateId: z.string().trim().min(12),
  guestAccessToken: z.string().trim().optional(),
  requestedFields: z.object({
    recipientName: z.string().trim().max(120).optional(),
    courseName: z.string().trim().max(160).optional(),
    durationLabel: z.string().trim().max(80).optional(),
    achievementDetails: z.string().trim().max(1000).optional(),
  }),
  reason: z.string().trim().min(10, "Please explain the correction needed").max(800),
});

export const adminRevokeSchema = z.object({
  reason: z.string().trim().min(5, "Mandatory revocation reason is required").max(500),
});

export const adminRefundSchema = z.object({
  reason: z.string().trim().min(5, "Refund reason is required").max(300),
  amountPaise: z.number().int().positive().optional(),
});

export const adminCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(100).optional(),
  code: z.string().trim().min(2).max(12),
  description: z.string().trim().min(5).max(600),
  issuanceBasis: z.string().trim().min(5).max(500),
  requiresEligibilityVerification: z.boolean().default(false),
  allowsInstantIssuance: z.boolean().default(true),
  defaultTemplateId: z.string().optional(),
  icon: z.string().default("Award"),
  displayOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const adminServiceSchema = z.object({
  categoryId: z.string().trim().min(12),
  title: z.string().trim().min(3).max(160),
  slug: z.string().trim().min(2).max(160).optional(),
  code: z.string().trim().min(2).max(20),
  courseName: z.string().trim().min(2).max(160),
  description: z.string().trim().min(5).max(1000),
  durations: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        days: z.number().int().min(1),
        priceInr: z.number().min(0),
        pricePaise: z.number().int().min(0).optional(),
        isActive: z.boolean().default(true),
      })
    )
    .min(1),
  basePricePaise: z.number().int().min(0).default(0),
  formatPricing: z
    .object({
      digitalPaise: z.number().int().min(0).default(0),
      hardCopyPaise: z.number().int().min(0).default(0),
    })
    .optional(),
  requiredFields: z.array(z.any()).optional().default([]),
  requiredDocuments: z.array(z.any()).optional().default([]),
  eligibilityRequirements: z.string().optional().default(""),
  templateId: z.string().optional(),
  termsVersionId: z.string().optional(),
  validityPolicy: z
    .object({
      hasExpiry: z.boolean().default(false),
      validityMonths: z.number().int().nullable().default(null),
      renewalAllowed: z.boolean().default(false),
      policySummary: z.string().default("Lifetime validity unless revoked by Softverra Technologies."),
    })
    .optional(),
  numberingPrefix: z.string().trim().min(2).max(20).default("NUV-CERT"),
  instantIssuance: z.boolean().default(true),
  requiresDates: z.boolean().default(false),
  requiresAchievementDetails: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const adminTemplateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).optional(),
  layoutType: z
    .enum(["classic_corporate", "modern_executive", "internship_formal", "achievement_gold"])
    .default("classic_corporate"),
  primaryColor: z.string().trim().default("#0F172A"),
  accentColor: z.string().trim().default("#1D4ED8"),
  organizationName: z.string().trim().default("Softverra Technologies"),
  headerTitle: z.string().trim().default("CERTIFICATE"),
  subtitle: z.string().trim().default("OF COMPLETION & ACHIEVEMENT"),
  bodyTemplate: z.string().trim().min(10),
  footerText: z.string().trim().default("Verify authenticity using the certificate ID or QR code."),
  signatoryName: z.string().trim().min(2),
  signatoryTitle: z.string().trim().min(2),
  showDuration: z.boolean().default(true),
  showQrCode: z.boolean().default(true),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
