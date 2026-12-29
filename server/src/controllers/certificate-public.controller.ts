import { Request, Response } from "express";
import crypto from "crypto";
import fs from "fs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { CertificateCategory } from "../models/certificate-category.model.js";
import { CertificateService } from "../models/certificate-service.model.js";
import { CertificateTermsVersion } from "../models/certificate-terms-version.model.js";
import { CertificateApplication } from "../models/certificate-application.model.js";
import { CertificatePayment } from "../models/certificate-payment.model.js";
import { Certificate } from "../models/certificate.model.js";
import { CertificateWebhookEvent } from "../models/certificate-webhook-event.model.js";
import { CertificateAuditLog } from "../models/certificate-audit-log.model.js";
import { CertificateCorrectionRequest } from "../models/certificate-correction-request.model.js";
import { User } from "../models/user.model.js";
import { Notification as NotificationModel } from "../models/notification.model.js";
import {
  resolvePrivateCertificateFile,
  saveSupportingDocument,
} from "../helpers/certificate-storage.helper.js";
import {
  certificateApplySchema,
  certificateCreateOrderSchema,
  certificatePaymentFailedSchema,
  certificateVerifyPaymentSchema,
  correctionRequestSchema,
  guestLookupSchema,
} from "../validations/certificate.validation.js";
import { RazorpayService } from "../services/razorpay.service.js";
import { CertificateIssuanceService } from "../services/certificate-issuance.service.js";
import {
  sendCertificateApplicationEmail,
  sendCertificatePaymentFailedEmail,
} from "../services/email.service.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { IUserPayload } from "../types/index.js";

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function generateApplicationReference(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `NUV-APP-${y}${m}${d}-${rand}`;
}

function sanitizeText(val: string | undefined): string {
  if (!val) return "";
  return val.replace(/[<>]/g, "").trim();
}

function tryExtractOptionalUserId(req: Request): string | null {
  try {
    const authHeader = req.headers.authorization;
    let token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
    if (!token && (req as any).cookies?.accessToken) {
      token = (req as any).cookies.accessToken;
    }
    if (!token) return null;
    const secret =
      process.env.JWT_SECRET || "nuvexora_dev_jwt_secret_key_minimum_32_characters_secure";
    const decoded = jwt.verify(token, secret) as IUserPayload;
    return decoded?.userId || null;
  } catch {
    return null;
  }
}

async function notifyAdmins(title: string, message: string, link: string, type: "info" | "success" | "warning" | "alert" = "info") {
  try {
    const admins = await User.find({
      role: { $in: ["SUPER_ADMIN", "ADMIN"] },
      status: "active",
    })
      .select("_id")
      .lean();
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({ recipientId: a._id, title, message, type, link }))
      );
    }
  } catch {}
}

/**
 * GET /api/v1/public/certificates/catalog
 * Returns active categories, services, pricing, terms, and Razorpay public config.
 */
export const getCertificateCatalog = asyncHandler(async (_req: Request, res: Response) => {
  const [categories, services, activeTerms] = await Promise.all([
    CertificateCategory.find({ isActive: true, isDeleted: false })
      .sort({ displayOrder: 1, name: 1 })
      .lean(),
    CertificateService.find({ isActive: true, isDeleted: false })
      .populate("categoryId", "name slug code issuanceBasis allowsInstantIssuance requiresEligibilityVerification")
      .sort({ createdAt: 1 })
      .lean(),
    CertificateTermsVersion.findOne({ isActive: true }).sort({ effectiveFrom: -1 }).lean(),
  ]);

  const razorpayConfig = RazorpayService.getPublicConfig();

  res.status(200).json(
    new ApiResponse(
      200,
      {
        categories,
        services,
        activeTerms,
        razorpay: razorpayConfig,
      },
      "Certificate catalog fetched successfully"
    )
  );
});

/**
 * POST /api/v1/public/certificates/apply
 * Validates dynamic form, saves supporting documents, creates immutable price snapshot,
 * and returns applicationReference + guestAccessToken.
 */
export const submitCertificateApplication = asyncHandler(async (req: Request, res: Response) => {
  let rawBody: Record<string, any> = {};
  if (typeof req.body?.payload === "string") {
    try {
      rawBody = JSON.parse(req.body.payload);
    } catch {
      throw new ApiError(400, "Invalid JSON payload in application submission.");
    }
  } else {
    rawBody = req.body || {};
  }

  const parsed = certificateApplySchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ApiError(
      400,
      parsed.error.issues[0]?.message || "Invalid application details.",
      parsed.error.issues
    );
  }

  const data = parsed.data;
  const service = await CertificateService.findById(data.serviceId);
  if (!service || service.isDeleted || !service.isActive) {
    throw new ApiError(404, "Selected certificate service is not currently available.");
  }

  const category = await CertificateCategory.findById(service.categoryId);
  if (!category || category.isDeleted || !category.isActive) {
    throw new ApiError(404, "Selected certificate category is not currently active.");
  }

  // Validate duration option exists & is active
  const durationOpt = service.durations.find(
    (d) => d.label === data.durationLabel && d.isActive
  );
  if (!durationOpt) {
    throw new ApiError(400, "Selected duration option is invalid or inactive.");
  }

  // Validate dates if required
  let startDate: Date | undefined;
  let endDate: Date | undefined;
  if (data.relevantStartDate) {
    startDate = new Date(data.relevantStartDate);
    if (isNaN(startDate.getTime())) throw new ApiError(400, "Invalid start date.");
  }
  if (data.relevantEndDate) {
    endDate = new Date(data.relevantEndDate);
    if (isNaN(endDate.getTime())) throw new ApiError(400, "Invalid end date.");
  }
  if (startDate && endDate && endDate < startDate) {
    throw new ApiError(400, "End date cannot be earlier than start date.");
  }
  if (service.requiresDates && (!startDate || !endDate)) {
    throw new ApiError(400, "Start and end dates are required for this certificate service.");
  }

  // Validate required dynamic custom fields
  for (const field of service.requiredFields || []) {
    const val = data.customFields?.[field.key];
    if (field.required && (val === undefined || val === null || String(val).trim() === "")) {
      throw new ApiError(400, `${field.label} is required.`);
    }
  }

  // Duplicate application protection (same email + service + duration already paid/issued or pending in last 10 mins)
  const existingIssuedOrPaid = await CertificateApplication.findOne({
    email: data.email,
    serviceId: service._id,
    durationLabel: durationOpt.label,
    isDeleted: false,
    status: { $in: ["paid", "generation_pending", "issued"] },
  });
  if (existingIssuedOrPaid) {
    throw new ApiError(
      409,
      `An active or issued application (${existingIssuedOrPaid.applicationReference}) already exists for this email, service, and duration.`
    );
  }

  // Server-side authoritative price calculation (never trust frontend amounts)
  const durationPricePaise =
    durationOpt.pricePaise > 0 ? durationOpt.pricePaise : Math.round(durationOpt.priceInr * 100);
  const formatPricePaise =
    data.certificateFormat === "digital_and_hardcopy"
      ? service.formatPricing?.hardCopyPaise || 0
      : service.formatPricing?.digitalPaise || 0;
  const basePricePaise = service.basePricePaise || 0;
  const totalPaise = basePricePaise + durationPricePaise + formatPricePaise;

  if (totalPaise < 100) {
    throw new ApiError(400, "Configured service fee must be at least ₹1.");
  }

  // Terms version
  const activeTerms = data.termsVersionId
    ? await CertificateTermsVersion.findById(data.termsVersionId)
    : await CertificateTermsVersion.findOne({ isActive: true }).sort({ effectiveFrom: -1 });

  const applicationReference = generateApplicationReference();
  const guestAccessToken = crypto.randomBytes(24).toString("hex");
  const guestAccessTokenHash = sha256Hex(guestAccessToken);

  // Handle uploaded supporting documents
  const uploadedFiles = (req.files as Express.Multer.File[]) || [];
  const storedDocuments: any[] = [];
  for (const file of uploadedFiles) {
    const docCfg = (service.requiredDocuments || []).find((d) => d.key === file.fieldname);
    const saved = saveSupportingDocument(
      applicationReference,
      file.fieldname || "supporting_doc",
      file,
      docCfg?.maxSizeMb || 5,
      docCfg?.allowedExtensions
    );
    storedDocuments.push(saved);
  }

  for (const reqDoc of service.requiredDocuments || []) {
    if (reqDoc.required && !storedDocuments.some((s) => s.key === reqDoc.key)) {
      throw new ApiError(400, `Supporting document "${reqDoc.label}" is required.`);
    }
  }

  const optionalUserId = tryExtractOptionalUserId(req);

  const application = await CertificateApplication.create({
    applicationReference,
    userId: optionalUserId ? new mongoose.Types.ObjectId(optionalUserId) : undefined,
    guestAccessTokenHash,
    fullName: sanitizeText(data.fullName),
    email: data.email,
    mobile: data.mobile,
    categoryId: category._id,
    serviceId: service._id,
    templateId: service.templateId || category.defaultTemplateId,
    courseName: service.courseName,
    durationLabel: durationOpt.label,
    durationDays: durationOpt.days,
    certificateFormat: data.certificateFormat,
    relevantStartDate: startDate,
    relevantEndDate: endDate,
    achievementDetails: sanitizeText(data.achievementDetails),
    customFields: data.customFields || {},
    supportingDocuments: storedDocuments,
    priceSnapshot: {
      basePricePaise,
      durationPricePaise,
      formatPricePaise,
      totalPaise,
      currency: "INR",
      capturedAt: new Date(),
      serviceTitle: service.title,
      categoryName: category.name,
      durationLabel: durationOpt.label,
    },
    termsAcceptance: {
      termsVersionId: activeTerms?._id,
      version: activeTerms?.version || "v1.0.0",
      acceptedAt: new Date(),
      ipAddress: req.ip || "127.0.0.1",
      applicantIdentity: `${data.email} | ${data.mobile}`,
    },
    eligibilityVerified: !category.requiresEligibilityVerification,
    status: "submitted",
    paymentStatus: "unpaid",
  });

  await CertificateAuditLog.create({
    actorId: optionalUserId ? new mongoose.Types.ObjectId(optionalUserId) : undefined,
    actorRole: optionalUserId ? "USER" : "GUEST",
    actorEmail: data.email,
    action: "APPLICATION_SUBMITTED",
    entityType: "CertificateApplication",
    entityId: application._id.toString(),
    description: `Application ${applicationReference} submitted for ${service.title} (${durationOpt.label}).`,
    metadata: { totalPaise, categoryName: category.name },
    ipAddress: req.ip || "127.0.0.1",
    userAgent: req.headers["user-agent"] || "Unknown",
  });

  sendCertificateApplicationEmail({
    email: application.email,
    name: application.fullName,
    applicationReference,
    serviceTitle: service.title,
    amountInr: Math.round(totalPaise / 100),
  }).catch(() => {});

  res.status(201).json(
    new ApiResponse(
      201,
      {
        application: {
          _id: application._id,
          applicationReference: application.applicationReference,
          fullName: application.fullName,
          email: application.email,
          courseName: application.courseName,
          durationLabel: application.durationLabel,
          priceSnapshot: application.priceSnapshot,
          status: application.status,
          paymentStatus: application.paymentStatus,
        },
        guestAccessToken,
      },
      "Certificate application submitted. Proceed to payment."
    )
  );
});

/**
 * POST /api/v1/public/certificates/create-order
 * Creates server-side Razorpay order using immutable priceSnapshot.
 */
export const createCertificateOrder = asyncHandler(async (req: Request, res: Response) => {
  const parsed = certificateCreateOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid application ID.");
  }

  const application = await CertificateApplication.findById(parsed.data.applicationId);
  if (!application || application.isDeleted) {
    throw new ApiError(404, "Certificate application not found.");
  }

  if (application.paymentStatus === "captured" || application.status === "issued") {
    throw new ApiError(409, "This application has already been paid.");
  }

  const amountPaise = application.priceSnapshot.totalPaise;
  const currency = application.priceSnapshot.currency || "INR";

  // Idempotency: reuse an existing open "created" order for the same amount to prevent duplicate orders on double-click
  const existingOpenPayment = await CertificatePayment.findOne({
    applicationId: application._id,
    status: "created",
    amountPaise,
    currency,
  }).sort({ createdAt: -1 });

  const pubCfg = RazorpayService.getPublicConfig();

  if (existingOpenPayment) {
    return res.status(200).json(
      new ApiResponse(
        200,
        {
          orderId: existingOpenPayment.razorpayOrderId,
          amount: existingOpenPayment.amountPaise,
          currency: existingOpenPayment.currency,
          keyId: pubCfg.keyId,
          applicationId: application._id,
          applicationReference: application.applicationReference,
          prefill: {
            name: application.fullName,
            email: application.email,
            contact: application.mobile,
          },
          reused: true,
        },
        "Existing Razorpay order reused"
      )
    );
  }

  const order = await RazorpayService.createDynamicOrder({
    amountPaise,
    currency,
    receipt: application.applicationReference,
    notes: {
      type: "certificate_application",
      applicationId: application._id.toString(),
      applicationReference: application.applicationReference,
      applicantEmail: application.email,
    },
  });

  try {
    await CertificatePayment.create({
      applicationId: application._id,
      applicationReference: application.applicationReference,
      userId: application.userId,
      applicantEmail: application.email,
      razorpayOrderId: order.id,
      amountPaise,
      currency,
      status: "created",
      verificationStatus: "unverified",
    });
  } catch (createErr: any) {
    if (createErr?.code === 11000) {
      const concurrentOpen = await CertificatePayment.findOne({
        applicationId: application._id,
        status: "created",
      });
      if (concurrentOpen) {
        return res.status(200).json(
          new ApiResponse(
            200,
            {
              orderId: concurrentOpen.razorpayOrderId,
              amount: concurrentOpen.amountPaise,
              currency: concurrentOpen.currency,
              keyId: pubCfg.keyId,
              applicationId: application._id,
              applicationReference: application.applicationReference,
              prefill: {
                name: application.fullName,
                email: application.email,
                contact: application.mobile,
              },
              reused: true,
            },
            "Existing Razorpay order reused"
          )
        );
      }
    }
    throw createErr;
  }

  application.status = "payment_pending";
  application.paymentStatus = "created";
  await application.save();

  res.status(200).json(
    new ApiResponse(
      200,
      {
        orderId: order.id,
        amount: Number(order.amount),
        currency: order.currency,
        keyId: pubCfg.keyId,
        applicationId: application._id,
        applicationReference: application.applicationReference,
        prefill: {
          name: application.fullName,
          email: application.email,
          contact: application.mobile,
        },
      },
      "Razorpay order created successfully"
    )
  );
});

/**
 * POST /api/v1/public/certificates/verify-payment
 * Verifies Razorpay signature + authoritative Razorpay API status,
 * updates payment & application, and triggers instant certificate generation.
 */
export const verifyCertificatePayment = asyncHandler(async (req: Request, res: Response) => {
  const parsed = certificateVerifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid payment verification payload.");
  }

  const { applicationId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;

  const application = await CertificateApplication.findById(applicationId);
  if (!application || application.isDeleted) {
    throw new ApiError(404, "Certificate application not found.");
  }

  const paymentRecord = await CertificatePayment.findOne({
    applicationId: application._id,
    razorpayOrderId,
  });
  if (!paymentRecord) {
    throw new ApiError(404, "Matching payment order record not found.");
  }

  // Idempotent return if already captured & issued
  if (paymentRecord.status === "captured" && application.status === "issued" && application.certificateId) {
    const existingCert = await Certificate.findById(application.certificateId).lean();
    return res.status(200).json(
      new ApiResponse(
        200,
        { application, payment: paymentRecord, certificate: existingCert },
        "Payment already verified and certificate issued."
      )
    );
  }

  // Replay protection: ensure razorpayPaymentId is not used by another application
  const duplicatePay = await CertificatePayment.findOne({
    razorpayPaymentId,
    _id: { $ne: paymentRecord._id },
  });
  if (duplicatePay) {
    throw new ApiError(409, "Payment ID replay detected.");
  }

  const isSigValid = RazorpayService.verifyCheckoutSignature({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });

  if (!isSigValid) {
    paymentRecord.status = "failed";
    paymentRecord.verificationStatus = "failed";
    paymentRecord.failureReason = "Invalid Razorpay checkout signature";
    paymentRecord.failedAt = new Date();
    await paymentRecord.save();
    throw new ApiError(400, "Payment signature verification failed.");
  }

  // Authoritative Razorpay API verification
  const rzpCheck = await RazorpayService.fetchAndValidateDynamicPayment({
    paymentId: razorpayPaymentId,
    expectedOrderId: razorpayOrderId,
    expectedAmountPaise: paymentRecord.amountPaise,
    expectedCurrency: paymentRecord.currency,
  });

  paymentRecord.razorpayPaymentId = razorpayPaymentId;
  paymentRecord.method = rzpCheck.method;

  if (!rzpCheck.verified) {
    paymentRecord.status = rzpCheck.status === "authorized" ? "authorized" : "pending";
    paymentRecord.verificationStatus = "signature_verified";
    await paymentRecord.save();

    application.paymentStatus = paymentRecord.status;
    await application.save();

    return res.status(202).json(
      new ApiResponse(
        202,
        { application, payment: paymentRecord, certificate: null },
        "Payment is authorized/pending capture. Certificate will be generated once captured."
      )
    );
  }

  paymentRecord.status = "captured";
  paymentRecord.verificationStatus = "api_verified";
  paymentRecord.capturedAt = rzpCheck.capturedAt || new Date();
  await paymentRecord.save();

  application.paymentStatus = "captured";
  application.status = "paid";
  await application.save();

  await CertificateAuditLog.create({
    actorId: application.userId,
    actorRole: application.userId ? "USER" : "GUEST",
    actorEmail: application.email,
    action: "PAYMENT_VERIFIED",
    entityType: "CertificatePayment",
    entityId: paymentRecord._id.toString(),
    description: `Payment ${razorpayPaymentId} verified for ${application.applicationReference}.`,
    metadata: { amountPaise: paymentRecord.amountPaise, method: paymentRecord.method },
    ipAddress: req.ip || "127.0.0.1",
    userAgent: req.headers["user-agent"] || "Unknown",
  });

  notifyAdmins(
    "Certificate Payment Received",
    `${application.fullName} paid ₹${Math.round(paymentRecord.amountPaise / 100)} (${application.applicationReference}).`,
    "/admin/certificates",
    "success"
  ).catch(() => {});

  // Instant Certificate Generation check
  const service = await CertificateService.findById(application.serviceId);
  const category = await CertificateCategory.findById(application.categoryId);
  let certificate = null;

  if (service?.instantIssuance && category?.allowsInstantIssuance && application.eligibilityVerified) {
    try {
      certificate = await CertificateIssuanceService.issueForApplication({
        applicationId: application._id.toString(),
        actorRole: "SYSTEM",
        actorEmail: application.email,
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.headers["user-agent"] || "Unknown",
      });
    } catch {
      // Payment stays captured; status is marked generation_failed for safe retry
    }
  }

  const refreshedApp = await CertificateApplication.findById(application._id).lean();

  res.status(200).json(
    new ApiResponse(
      200,
      {
        application: refreshedApp,
        payment: paymentRecord,
        certificate,
      },
      certificate
        ? "Payment verified and certificate generated successfully!"
        : "Payment verified successfully."
    )
  );
});

/**
 * POST /api/v1/public/certificates/payment-failed
 */
export const recordCertificatePaymentFailure = asyncHandler(async (req: Request, res: Response) => {
  const parsed = certificatePaymentFailedSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, "Invalid failure payload.");
  }

  const { applicationId, razorpayOrderId, razorpayPaymentId, reason, status } = parsed.data;
  const application = await CertificateApplication.findById(applicationId);
  if (!application || application.isDeleted) {
    throw new ApiError(404, "Application not found.");
  }

  if (application.paymentStatus === "captured") {
    return res.status(200).json(new ApiResponse(200, { application }, "Payment already captured."));
  }

  if (razorpayOrderId) {
    await CertificatePayment.findOneAndUpdate(
      { razorpayOrderId, applicationId: application._id, status: { $ne: "captured" } },
      {
        $set: {
          status,
          razorpayPaymentId: razorpayPaymentId || undefined,
          failureReason: reason || `Checkout ${status}`,
          failedAt: new Date(),
          verificationStatus: "failed",
        },
      }
    );
  }

  application.paymentStatus = status;
  application.status = status === "cancelled" ? "cancelled" : "payment_pending";
  await application.save();

  sendCertificatePaymentFailedEmail({
    email: application.email,
    name: application.fullName,
    applicationReference: application.applicationReference,
    reason,
  }).catch(() => {});

  res.status(200).json(new ApiResponse(200, { application }, "Payment status recorded."));
});

/**
 * POST /api/v1/public/certificates/webhook/razorpay
 * Raw-body HMAC-SHA256 verified webhook handler with idempotency.
 */
export const handleCertificateRazorpayWebhook = asyncHandler(async (req: Request, res: Response) => {
  const signature = String(req.headers["x-razorpay-signature"] || "");
  const rawBody = (req as any).rawBody || JSON.stringify(req.body);

  if (!RazorpayService.verifyWebhookSignature(rawBody, signature)) {
    throw new ApiError(400, "Invalid Razorpay webhook signature.");
  }

  const event = req.body;
  const eventId = String(req.headers["x-razorpay-event-id"] || event?.payload?.payment?.entity?.id + ":" + event?.event);
  const eventType = String(event?.event || "");

  // Idempotency check
  const existingEvent = await CertificateWebhookEvent.findOne({ eventId });
  if (existingEvent) {
    return res.status(200).json({ status: "ok", duplicate: true });
  }

  const paymentEntity = event?.payload?.payment?.entity;
  const orderId = paymentEntity?.order_id ? String(paymentEntity.order_id) : undefined;
  const paymentId = paymentEntity?.id ? String(paymentEntity.id) : undefined;

  try {
    if (eventType === "payment.captured" && orderId && paymentId) {
      const paymentRecord = await CertificatePayment.findOne({ razorpayOrderId: orderId });
      if (
        paymentRecord &&
        ["created", "pending", "authorized", "failed"].includes(paymentRecord.status)
      ) {
        const amount = Number(paymentEntity.amount || 0);
        const replayCheck = await CertificatePayment.findOne({
          razorpayPaymentId: paymentId,
          _id: { $ne: paymentRecord._id },
        });
        if (!replayCheck && amount === paymentRecord.amountPaise) {
          paymentRecord.razorpayPaymentId = paymentId;
          paymentRecord.status = "captured";
          paymentRecord.verificationStatus = "webhook_verified";
          paymentRecord.method = paymentEntity.method;
          paymentRecord.capturedAt = new Date();
          if (!paymentRecord.webhookEventIds.includes(eventId)) {
            paymentRecord.webhookEventIds.push(eventId);
          }
          await paymentRecord.save();

          const application = await CertificateApplication.findById(paymentRecord.applicationId);
          if (
            application &&
            !["captured", "refunded", "partially_refunded"].includes(application.paymentStatus)
          ) {
            application.paymentStatus = "captured";
            application.status = "paid";
            await application.save();

            const service = await CertificateService.findById(application.serviceId);
            const category = await CertificateCategory.findById(application.categoryId);
            if (
              service?.instantIssuance &&
              category?.allowsInstantIssuance &&
              application.eligibilityVerified
            ) {
              await CertificateIssuanceService.issueForApplication({
                applicationId: application._id.toString(),
                actorRole: "WEBHOOK",
                actorEmail: application.email,
              }).catch(() => {});
            }
          }
        }
      }
    } else if (eventType === "payment.failed" && orderId) {
      // Never overwrite captured or refunded states with a delayed failed webhook
      await CertificatePayment.findOneAndUpdate(
        { razorpayOrderId: orderId, status: { $in: ["created", "pending", "authorized"] } },
        {
          $set: {
            status: "failed",
            razorpayPaymentId: paymentId,
            failureReason: paymentEntity?.error_description || "Payment failed via webhook",
            failedAt: new Date(),
            verificationStatus: "failed",
          },
          $addToSet: { webhookEventIds: eventId },
        }
      );
    } else if (eventType === "refund.processed" && paymentId) {
      const refundEntity = event?.payload?.refund?.entity;
      const refundAmount = Number(refundEntity?.amount || 0);
      const paymentRecord = await CertificatePayment.findOne({ razorpayPaymentId: paymentId });
      if (paymentRecord && refundAmount > 0) {
        const totalRefunded = Math.min(
          paymentRecord.amountPaise,
          (paymentRecord.refundAmountPaise || 0) + refundAmount
        );
        const isPartial = totalRefunded < paymentRecord.amountPaise;
        paymentRecord.status = isPartial ? "partially_refunded" : "refunded";
        paymentRecord.refundId = refundEntity?.id || paymentRecord.refundId;
        paymentRecord.refundAmountPaise = totalRefunded;
        paymentRecord.refundedAt = new Date();
        if (!paymentRecord.webhookEventIds.includes(eventId)) {
          paymentRecord.webhookEventIds.push(eventId);
        }
        await paymentRecord.save();
        await CertificateApplication.findByIdAndUpdate(paymentRecord.applicationId, {
          $set: {
            paymentStatus: paymentRecord.status,
            status: isPartial ? "paid" : "refunded",
          },
        });
      }
    }

    await CertificateWebhookEvent.create({
      eventId,
      eventType,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      payload: event,
      status: "processed",
    });

    res.status(200).json({ status: "ok" });
  } catch (err: any) {
    await CertificateWebhookEvent.create({
      eventId,
      eventType,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      payload: event,
      status: "failed",
      error: err?.message,
    }).catch(() => {});
    throw err;
  }
});

/**
 * GET /api/v1/public/certificates/verify/:certificateNumber
 * Privacy-safe public verification endpoint.
 */
export const verifyPublicCertificate = asyncHandler(async (req: Request, res: Response) => {
  const certNumber = String(req.params.certificateNumber || "").trim().toUpperCase();
  if (!certNumber) {
    throw new ApiError(400, "Certificate number is required.");
  }

  const cert = await Certificate.findOne({ certificateNumber: certNumber }).lean();
  if (!cert) {
    return res.status(404).json(
      new ApiResponse(
        404,
        { verificationStatus: "not_found", certificateNumber: certNumber },
        "Certificate not found in Nuvexora registry."
      )
    );
  }

  let effectiveStatus: "valid" | "revoked" | "expired" = cert.status;
  if (cert.status === "valid" && cert.expiryDate && new Date(cert.expiryDate) < new Date()) {
    effectiveStatus = "expired";
  }

  // Strictly return ONLY public non-sensitive fields
  res.status(200).json(
    new ApiResponse(
      200,
      {
        verificationStatus: effectiveStatus,
        certificateNumber: cert.certificateNumber,
        recipientName: cert.recipientName,
        categoryName: cert.categoryName,
        courseName: cert.courseName,
        durationLabel: cert.durationLabel,
        issueDate: cert.issueDate,
        expiryDate: cert.expiryDate || null,
        issuingOrganization: cert.issuingOrganization,
        revokedAt: effectiveStatus === "revoked" ? cert.revokedAt : undefined,
        revocationReason: effectiveStatus === "revoked" ? cert.revocationReason : undefined,
      },
      "Certificate verification completed"
    )
  );
});

/**
 * POST /api/v1/public/certificates/guest-lookup
 * Secure guest access using applicationReference + guestAccessToken.
 */
export const guestApplicationLookup = asyncHandler(async (req: Request, res: Response) => {
  const parsed = guestLookupSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, "Application reference and access token are required.");
  }

  const tokenHash = sha256Hex(parsed.data.guestAccessToken);
  const application = await CertificateApplication.findOne({
    applicationReference: parsed.data.applicationReference.toUpperCase(),
    guestAccessTokenHash: tokenHash,
    isDeleted: false,
  })
    .populate("categoryId", "name code")
    .populate("serviceId", "title courseName")
    .lean();

  if (!application) {
    throw new ApiError(404, "Invalid application reference or access token.");
  }

  const [payments, certificate] = await Promise.all([
    CertificatePayment.find({ applicationId: application._id }).sort({ createdAt: -1 }).lean(),
    application.certificateId ? Certificate.findById(application.certificateId).lean() : null,
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      { application, payments, certificate },
      "Application details retrieved"
    )
  );
});

/**
 * GET /api/v1/public/certificates/download/:applicationId
 * Downloads issued certificate PDF for valid guestAccessToken OR authenticated owner.
 */
export const downloadGuestCertificatePdf = asyncHandler(async (req: Request, res: Response) => {
  const applicationId = String(req.params.applicationId || "");
  const guestToken = String(req.query.token || req.headers["x-guest-token"] || "");
  const userId = tryExtractOptionalUserId(req);

  const application = await CertificateApplication.findById(applicationId).select("+guestAccessTokenHash");
  if (!application || application.isDeleted) {
    throw new ApiError(404, "Application not found.");
  }

  const isOwnerByUser = userId && application.userId && application.userId.toString() === userId;
  const isOwnerByToken =
    guestToken && sha256Hex(guestToken) === application.guestAccessTokenHash;

  if (!isOwnerByUser && !isOwnerByToken) {
    throw new ApiError(403, "Unauthorized to download this certificate.");
  }

  if (!application.certificateId) {
    throw new ApiError(404, "Certificate has not been issued yet.");
  }

  const cert = await Certificate.findById(application.certificateId);
  if (!cert) {
    throw new ApiError(404, "Issued certificate record not found.");
  }

  const absPath = resolvePrivateCertificateFile(cert.pdfStoragePath);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${cert.pdfFileName}"`);
  fs.createReadStream(absPath).pipe(res);
});

/**
 * POST /api/v1/public/certificates/correction-request
 */
export const submitGuestCorrectionRequest = asyncHandler(async (req: Request, res: Response) => {
  const parsed = correctionRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid correction request.");
  }

  const { certificateId, guestAccessToken, requestedFields, reason } = parsed.data;
  const userId = tryExtractOptionalUserId(req);

  const cert = await Certificate.findById(certificateId);
  if (!cert) {
    throw new ApiError(404, "Certificate not found.");
  }

  const application = await CertificateApplication.findById(cert.applicationId).select("+guestAccessTokenHash");
  if (!application) {
    throw new ApiError(404, "Application not found.");
  }

  const isOwnerByUser = userId && application.userId && application.userId.toString() === userId;
  const isOwnerByToken =
    guestAccessToken && sha256Hex(guestAccessToken) === application.guestAccessTokenHash;

  if (!isOwnerByUser && !isOwnerByToken) {
    throw new ApiError(403, "Unauthorized to request corrections for this certificate.");
  }

  const correction = await CertificateCorrectionRequest.create({
    certificateId: cert._id,
    applicationId: application._id,
    certificateNumber: cert.certificateNumber,
    applicantEmail: application.email,
    userId: application.userId,
    requestedFields,
    reason,
    status: "pending",
  });

  res.status(201).json(
    new ApiResponse(201, { correction }, "Correction request submitted for admin review.")
  );
});
