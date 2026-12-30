"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminTemplateSchema = exports.adminServiceSchema = exports.adminCategorySchema = exports.adminRefundSchema = exports.adminRevokeSchema = exports.correctionRequestSchema = exports.guestLookupSchema = exports.certificatePaymentFailedSchema = exports.certificateVerifyPaymentSchema = exports.certificateCreateOrderSchema = exports.certificateApplySchema = void 0;
const zod_1 = require("zod");
const indianMobileRegex = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;
exports.certificateApplySchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2, "Full legal name is required").max(120),
    email: zod_1.z.string().trim().email("Valid email address is required").toLowerCase(),
    mobile: zod_1.z
        .string()
        .trim()
        .regex(indianMobileRegex, "Valid 10-digit Indian mobile number is required"),
    serviceId: zod_1.z.string().trim().min(12, "Certificate service is required"),
    durationLabel: zod_1.z.string().trim().min(1, "Duration is required"),
    certificateFormat: zod_1.z.enum(["digital", "digital_and_hardcopy"]).default("digital"),
    relevantStartDate: zod_1.z.string().optional().or(zod_1.z.literal("")),
    relevantEndDate: zod_1.z.string().optional().or(zod_1.z.literal("")),
    achievementDetails: zod_1.z.string().trim().max(1000).optional().or(zod_1.z.literal("")),
    customFields: zod_1.z.record(zod_1.z.any()).optional().default({}),
    termsAccepted: zod_1.z.boolean().refine((v) => v === true, {
        message: "You must accept the applicable Terms and Conditions",
    }),
    termsVersionId: zod_1.z.string().optional(),
});
exports.certificateCreateOrderSchema = zod_1.z.object({
    applicationId: zod_1.z.string().trim().min(12, "Application ID is required"),
});
exports.certificateVerifyPaymentSchema = zod_1.z.object({
    applicationId: zod_1.z.string().trim().min(12),
    razorpayOrderId: zod_1.z.string().trim().min(5),
    razorpayPaymentId: zod_1.z.string().trim().min(5),
    razorpaySignature: zod_1.z.string().trim().min(10),
});
exports.certificatePaymentFailedSchema = zod_1.z.object({
    applicationId: zod_1.z.string().trim().min(12),
    razorpayOrderId: zod_1.z.string().trim().optional(),
    razorpayPaymentId: zod_1.z.string().trim().optional(),
    reason: zod_1.z.string().trim().max(300).optional(),
    status: zod_1.z.enum(["failed", "cancelled"]).default("failed"),
});
exports.guestLookupSchema = zod_1.z.object({
    applicationReference: zod_1.z.string().trim().min(6),
    guestAccessToken: zod_1.z.string().trim().min(16),
});
exports.correctionRequestSchema = zod_1.z.object({
    certificateId: zod_1.z.string().trim().min(12),
    guestAccessToken: zod_1.z.string().trim().optional(),
    requestedFields: zod_1.z.object({
        recipientName: zod_1.z.string().trim().max(120).optional(),
        courseName: zod_1.z.string().trim().max(160).optional(),
        durationLabel: zod_1.z.string().trim().max(80).optional(),
        achievementDetails: zod_1.z.string().trim().max(1000).optional(),
    }),
    reason: zod_1.z.string().trim().min(10, "Please explain the correction needed").max(800),
});
exports.adminRevokeSchema = zod_1.z.object({
    reason: zod_1.z.string().trim().min(5, "Mandatory revocation reason is required").max(500),
});
exports.adminRefundSchema = zod_1.z.object({
    reason: zod_1.z.string().trim().min(5, "Refund reason is required").max(300),
    amountPaise: zod_1.z.number().int().positive().optional(),
});
exports.adminCategorySchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(100),
    slug: zod_1.z.string().trim().min(2).max(100).optional(),
    code: zod_1.z.string().trim().min(2).max(12),
    description: zod_1.z.string().trim().min(5).max(600),
    issuanceBasis: zod_1.z.string().trim().min(5).max(500),
    requiresEligibilityVerification: zod_1.z.boolean().default(false),
    allowsInstantIssuance: zod_1.z.boolean().default(true),
    defaultTemplateId: zod_1.z.string().optional(),
    icon: zod_1.z.string().default("Award"),
    displayOrder: zod_1.z.number().int().default(0),
    isActive: zod_1.z.boolean().default(true),
});
exports.adminServiceSchema = zod_1.z.object({
    categoryId: zod_1.z.string().trim().min(12),
    title: zod_1.z.string().trim().min(3).max(160),
    slug: zod_1.z.string().trim().min(2).max(160).optional(),
    code: zod_1.z.string().trim().min(2).max(20),
    courseName: zod_1.z.string().trim().min(2).max(160),
    description: zod_1.z.string().trim().min(5).max(1000),
    durations: zod_1.z
        .array(zod_1.z.object({
        label: zod_1.z.string().trim().min(1),
        days: zod_1.z.number().int().min(1),
        priceInr: zod_1.z.number().min(0),
        pricePaise: zod_1.z.number().int().min(0).optional(),
        isActive: zod_1.z.boolean().default(true),
    }))
        .min(1),
    basePricePaise: zod_1.z.number().int().min(0).default(0),
    formatPricing: zod_1.z
        .object({
        digitalPaise: zod_1.z.number().int().min(0).default(0),
        hardCopyPaise: zod_1.z.number().int().min(0).default(0),
    })
        .optional(),
    requiredFields: zod_1.z.array(zod_1.z.any()).optional().default([]),
    requiredDocuments: zod_1.z.array(zod_1.z.any()).optional().default([]),
    eligibilityRequirements: zod_1.z.string().optional().default(""),
    templateId: zod_1.z.string().optional(),
    termsVersionId: zod_1.z.string().optional(),
    validityPolicy: zod_1.z
        .object({
        hasExpiry: zod_1.z.boolean().default(false),
        validityMonths: zod_1.z.number().int().nullable().default(null),
        renewalAllowed: zod_1.z.boolean().default(false),
        policySummary: zod_1.z.string().default("Lifetime validity unless revoked by Softverra Technologies."),
    })
        .optional(),
    numberingPrefix: zod_1.z.string().trim().min(2).max(20).default("NUV-CERT"),
    instantIssuance: zod_1.z.boolean().default(true),
    requiresDates: zod_1.z.boolean().default(false),
    requiresAchievementDetails: zod_1.z.boolean().default(true),
    isActive: zod_1.z.boolean().default(true),
});
exports.adminTemplateSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(120),
    slug: zod_1.z.string().trim().min(2).max(120).optional(),
    layoutType: zod_1.z
        .enum(["classic_corporate", "modern_executive", "internship_formal", "achievement_gold"])
        .default("classic_corporate"),
    primaryColor: zod_1.z.string().trim().default("#0F172A"),
    accentColor: zod_1.z.string().trim().default("#1D4ED8"),
    organizationName: zod_1.z.string().trim().default("Softverra Technologies"),
    headerTitle: zod_1.z.string().trim().default("CERTIFICATE"),
    subtitle: zod_1.z.string().trim().default("OF COMPLETION & ACHIEVEMENT"),
    bodyTemplate: zod_1.z.string().trim().min(10),
    footerText: zod_1.z.string().trim().default("Verify authenticity using the certificate ID or QR code."),
    signatoryName: zod_1.z.string().trim().min(2),
    signatoryTitle: zod_1.z.string().trim().min(2),
    showDuration: zod_1.z.boolean().default(true),
    showQrCode: zod_1.z.boolean().default(true),
    isDefault: zod_1.z.boolean().default(false),
    isActive: zod_1.z.boolean().default(true),
});
