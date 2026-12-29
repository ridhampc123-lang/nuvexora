"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitGuestCorrectionRequest = exports.downloadGuestCertificatePdf = exports.guestApplicationLookup = exports.verifyPublicCertificate = exports.handleCertificateRazorpayWebhook = exports.recordCertificatePaymentFailure = exports.verifyCertificatePayment = exports.createCertificateOrder = exports.submitCertificateApplication = exports.getCertificateCatalog = void 0;
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = __importDefault(require("fs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const mongoose_1 = __importDefault(require("mongoose"));
const certificate_category_model_js_1 = require("../models/certificate-category.model.js");
const certificate_service_model_js_1 = require("../models/certificate-service.model.js");
const certificate_terms_version_model_js_1 = require("../models/certificate-terms-version.model.js");
const certificate_application_model_js_1 = require("../models/certificate-application.model.js");
const certificate_payment_model_js_1 = require("../models/certificate-payment.model.js");
const certificate_model_js_1 = require("../models/certificate.model.js");
const certificate_webhook_event_model_js_1 = require("../models/certificate-webhook-event.model.js");
const certificate_audit_log_model_js_1 = require("../models/certificate-audit-log.model.js");
const certificate_correction_request_model_js_1 = require("../models/certificate-correction-request.model.js");
const user_model_js_1 = require("../models/user.model.js");
const notification_model_js_1 = require("../models/notification.model.js");
const certificate_storage_helper_js_1 = require("../helpers/certificate-storage.helper.js");
const certificate_validation_js_1 = require("../validations/certificate.validation.js");
const razorpay_service_js_1 = require("../services/razorpay.service.js");
const certificate_issuance_service_js_1 = require("../services/certificate-issuance.service.js");
const email_service_js_1 = require("../services/email.service.js");
const api_error_js_1 = require("../utils/api-error.js");
const api_response_js_1 = require("../utils/api-response.js");
const async_handler_js_1 = require("../utils/async-handler.js");
function sha256Hex(value) {
    return crypto_1.default.createHash("sha256").update(value).digest("hex");
}
function generateApplicationReference() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const rand = crypto_1.default.randomBytes(3).toString("hex").toUpperCase();
    return `NUV-APP-${y}${m}${d}-${rand}`;
}
function sanitizeText(val) {
    if (!val)
        return "";
    return val.replace(/[<>]/g, "").trim();
}
function tryExtractOptionalUserId(req) {
    try {
        const authHeader = req.headers.authorization;
        let token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
        if (!token && req.cookies?.accessToken) {
            token = req.cookies.accessToken;
        }
        if (!token)
            return null;
        const secret = process.env.JWT_SECRET || "nuvexora_dev_jwt_secret_key_minimum_32_characters_secure";
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        return decoded?.userId || null;
    }
    catch {
        return null;
    }
}
async function notifyAdmins(title, message, link, type = "info") {
    try {
        const admins = await user_model_js_1.User.find({
            role: { $in: ["SUPER_ADMIN", "ADMIN"] },
            status: "active",
        })
            .select("_id")
            .lean();
        if (admins.length > 0) {
            await notification_model_js_1.Notification.insertMany(admins.map((a) => ({ recipientId: a._id, title, message, type, link })));
        }
    }
    catch { }
}
/**
 * GET /api/v1/public/certificates/catalog
 * Returns active categories, services, pricing, terms, and Razorpay public config.
 */
exports.getCertificateCatalog = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const [categories, services, activeTerms] = await Promise.all([
        certificate_category_model_js_1.CertificateCategory.find({ isActive: true, isDeleted: false })
            .sort({ displayOrder: 1, name: 1 })
            .lean(),
        certificate_service_model_js_1.CertificateService.find({ isActive: true, isDeleted: false })
            .populate("categoryId", "name slug code issuanceBasis allowsInstantIssuance requiresEligibilityVerification")
            .sort({ createdAt: 1 })
            .lean(),
        certificate_terms_version_model_js_1.CertificateTermsVersion.findOne({ isActive: true }).sort({ effectiveFrom: -1 }).lean(),
    ]);
    const razorpayConfig = razorpay_service_js_1.RazorpayService.getPublicConfig();
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
        categories,
        services,
        activeTerms,
        razorpay: razorpayConfig,
    }, "Certificate catalog fetched successfully"));
});
/**
 * POST /api/v1/public/certificates/apply
 * Validates dynamic form, saves supporting documents, creates immutable price snapshot,
 * and returns applicationReference + guestAccessToken.
 */
exports.submitCertificateApplication = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    let rawBody = {};
    if (typeof req.body?.payload === "string") {
        try {
            rawBody = JSON.parse(req.body.payload);
        }
        catch {
            throw new api_error_js_1.ApiError(400, "Invalid JSON payload in application submission.");
        }
    }
    else {
        rawBody = req.body || {};
    }
    const parsed = certificate_validation_js_1.certificateApplySchema.safeParse(rawBody);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid application details.", parsed.error.issues);
    }
    const data = parsed.data;
    const service = await certificate_service_model_js_1.CertificateService.findById(data.serviceId);
    if (!service || service.isDeleted || !service.isActive) {
        throw new api_error_js_1.ApiError(404, "Selected certificate service is not currently available.");
    }
    const category = await certificate_category_model_js_1.CertificateCategory.findById(service.categoryId);
    if (!category || category.isDeleted || !category.isActive) {
        throw new api_error_js_1.ApiError(404, "Selected certificate category is not currently active.");
    }
    // Validate duration option exists & is active
    const durationOpt = service.durations.find((d) => d.label === data.durationLabel && d.isActive);
    if (!durationOpt) {
        throw new api_error_js_1.ApiError(400, "Selected duration option is invalid or inactive.");
    }
    // Validate dates if required
    let startDate;
    let endDate;
    if (data.relevantStartDate) {
        startDate = new Date(data.relevantStartDate);
        if (isNaN(startDate.getTime()))
            throw new api_error_js_1.ApiError(400, "Invalid start date.");
    }
    if (data.relevantEndDate) {
        endDate = new Date(data.relevantEndDate);
        if (isNaN(endDate.getTime()))
            throw new api_error_js_1.ApiError(400, "Invalid end date.");
    }
    if (startDate && endDate && endDate < startDate) {
        throw new api_error_js_1.ApiError(400, "End date cannot be earlier than start date.");
    }
    if (service.requiresDates && (!startDate || !endDate)) {
        throw new api_error_js_1.ApiError(400, "Start and end dates are required for this certificate service.");
    }
    // Validate required dynamic custom fields
    for (const field of service.requiredFields || []) {
        const val = data.customFields?.[field.key];
        if (field.required && (val === undefined || val === null || String(val).trim() === "")) {
            throw new api_error_js_1.ApiError(400, `${field.label} is required.`);
        }
    }
    // Duplicate application protection (same email + service + duration already paid/issued or pending in last 10 mins)
    const existingIssuedOrPaid = await certificate_application_model_js_1.CertificateApplication.findOne({
        email: data.email,
        serviceId: service._id,
        durationLabel: durationOpt.label,
        isDeleted: false,
        status: { $in: ["paid", "generation_pending", "issued"] },
    });
    if (existingIssuedOrPaid) {
        throw new api_error_js_1.ApiError(409, `An active or issued application (${existingIssuedOrPaid.applicationReference}) already exists for this email, service, and duration.`);
    }
    // Server-side authoritative price calculation (never trust frontend amounts)
    const durationPricePaise = durationOpt.pricePaise > 0 ? durationOpt.pricePaise : Math.round(durationOpt.priceInr * 100);
    const formatPricePaise = data.certificateFormat === "digital_and_hardcopy"
        ? service.formatPricing?.hardCopyPaise || 0
        : service.formatPricing?.digitalPaise || 0;
    const basePricePaise = service.basePricePaise || 0;
    const totalPaise = basePricePaise + durationPricePaise + formatPricePaise;
    if (totalPaise < 100) {
        throw new api_error_js_1.ApiError(400, "Configured service fee must be at least ₹1.");
    }
    // Terms version
    const activeTerms = data.termsVersionId
        ? await certificate_terms_version_model_js_1.CertificateTermsVersion.findById(data.termsVersionId)
        : await certificate_terms_version_model_js_1.CertificateTermsVersion.findOne({ isActive: true }).sort({ effectiveFrom: -1 });
    const applicationReference = generateApplicationReference();
    const guestAccessToken = crypto_1.default.randomBytes(24).toString("hex");
    const guestAccessTokenHash = sha256Hex(guestAccessToken);
    // Handle uploaded supporting documents
    const uploadedFiles = req.files || [];
    const storedDocuments = [];
    for (const file of uploadedFiles) {
        const docCfg = (service.requiredDocuments || []).find((d) => d.key === file.fieldname);
        const saved = (0, certificate_storage_helper_js_1.saveSupportingDocument)(applicationReference, file.fieldname || "supporting_doc", file, docCfg?.maxSizeMb || 5, docCfg?.allowedExtensions);
        storedDocuments.push(saved);
    }
    for (const reqDoc of service.requiredDocuments || []) {
        if (reqDoc.required && !storedDocuments.some((s) => s.key === reqDoc.key)) {
            throw new api_error_js_1.ApiError(400, `Supporting document "${reqDoc.label}" is required.`);
        }
    }
    const optionalUserId = tryExtractOptionalUserId(req);
    const application = await certificate_application_model_js_1.CertificateApplication.create({
        applicationReference,
        userId: optionalUserId ? new mongoose_1.default.Types.ObjectId(optionalUserId) : undefined,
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
    await certificate_audit_log_model_js_1.CertificateAuditLog.create({
        actorId: optionalUserId ? new mongoose_1.default.Types.ObjectId(optionalUserId) : undefined,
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
    (0, email_service_js_1.sendCertificateApplicationEmail)({
        email: application.email,
        name: application.fullName,
        applicationReference,
        serviceTitle: service.title,
        amountInr: Math.round(totalPaise / 100),
    }).catch(() => { });
    res.status(201).json(new api_response_js_1.ApiResponse(201, {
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
    }, "Certificate application submitted. Proceed to payment."));
});
/**
 * POST /api/v1/public/certificates/create-order
 * Creates server-side Razorpay order using immutable priceSnapshot.
 */
exports.createCertificateOrder = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.certificateCreateOrderSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid application ID.");
    }
    const application = await certificate_application_model_js_1.CertificateApplication.findById(parsed.data.applicationId);
    if (!application || application.isDeleted) {
        throw new api_error_js_1.ApiError(404, "Certificate application not found.");
    }
    if (application.paymentStatus === "captured" || application.status === "issued") {
        throw new api_error_js_1.ApiError(409, "This application has already been paid.");
    }
    const amountPaise = application.priceSnapshot.totalPaise;
    const currency = application.priceSnapshot.currency || "INR";
    // Idempotency: reuse an existing open "created" order for the same amount to prevent duplicate orders on double-click
    const existingOpenPayment = await certificate_payment_model_js_1.CertificatePayment.findOne({
        applicationId: application._id,
        status: "created",
        amountPaise,
        currency,
    }).sort({ createdAt: -1 });
    const pubCfg = razorpay_service_js_1.RazorpayService.getPublicConfig();
    if (existingOpenPayment) {
        return res.status(200).json(new api_response_js_1.ApiResponse(200, {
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
        }, "Existing Razorpay order reused"));
    }
    const order = await razorpay_service_js_1.RazorpayService.createDynamicOrder({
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
        await certificate_payment_model_js_1.CertificatePayment.create({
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
    }
    catch (createErr) {
        if (createErr?.code === 11000) {
            const concurrentOpen = await certificate_payment_model_js_1.CertificatePayment.findOne({
                applicationId: application._id,
                status: "created",
            });
            if (concurrentOpen) {
                return res.status(200).json(new api_response_js_1.ApiResponse(200, {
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
                }, "Existing Razorpay order reused"));
            }
        }
        throw createErr;
    }
    application.status = "payment_pending";
    application.paymentStatus = "created";
    await application.save();
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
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
    }, "Razorpay order created successfully"));
});
/**
 * POST /api/v1/public/certificates/verify-payment
 * Verifies Razorpay signature + authoritative Razorpay API status,
 * updates payment & application, and triggers instant certificate generation.
 */
exports.verifyCertificatePayment = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.certificateVerifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid payment verification payload.");
    }
    const { applicationId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;
    const application = await certificate_application_model_js_1.CertificateApplication.findById(applicationId);
    if (!application || application.isDeleted) {
        throw new api_error_js_1.ApiError(404, "Certificate application not found.");
    }
    const paymentRecord = await certificate_payment_model_js_1.CertificatePayment.findOne({
        applicationId: application._id,
        razorpayOrderId,
    });
    if (!paymentRecord) {
        throw new api_error_js_1.ApiError(404, "Matching payment order record not found.");
    }
    // Idempotent return if already captured & issued
    if (paymentRecord.status === "captured" && application.status === "issued" && application.certificateId) {
        const existingCert = await certificate_model_js_1.Certificate.findById(application.certificateId).lean();
        return res.status(200).json(new api_response_js_1.ApiResponse(200, { application, payment: paymentRecord, certificate: existingCert }, "Payment already verified and certificate issued."));
    }
    // Replay protection: ensure razorpayPaymentId is not used by another application
    const duplicatePay = await certificate_payment_model_js_1.CertificatePayment.findOne({
        razorpayPaymentId,
        _id: { $ne: paymentRecord._id },
    });
    if (duplicatePay) {
        throw new api_error_js_1.ApiError(409, "Payment ID replay detected.");
    }
    const isSigValid = razorpay_service_js_1.RazorpayService.verifyCheckoutSignature({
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
        throw new api_error_js_1.ApiError(400, "Payment signature verification failed.");
    }
    // Authoritative Razorpay API verification
    const rzpCheck = await razorpay_service_js_1.RazorpayService.fetchAndValidateDynamicPayment({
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
        return res.status(202).json(new api_response_js_1.ApiResponse(202, { application, payment: paymentRecord, certificate: null }, "Payment is authorized/pending capture. Certificate will be generated once captured."));
    }
    paymentRecord.status = "captured";
    paymentRecord.verificationStatus = "api_verified";
    paymentRecord.capturedAt = rzpCheck.capturedAt || new Date();
    await paymentRecord.save();
    application.paymentStatus = "captured";
    application.status = "paid";
    await application.save();
    await certificate_audit_log_model_js_1.CertificateAuditLog.create({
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
    notifyAdmins("Certificate Payment Received", `${application.fullName} paid ₹${Math.round(paymentRecord.amountPaise / 100)} (${application.applicationReference}).`, "/admin/certificates", "success").catch(() => { });
    // Instant Certificate Generation check
    const service = await certificate_service_model_js_1.CertificateService.findById(application.serviceId);
    const category = await certificate_category_model_js_1.CertificateCategory.findById(application.categoryId);
    let certificate = null;
    if (service?.instantIssuance && category?.allowsInstantIssuance && application.eligibilityVerified) {
        try {
            certificate = await certificate_issuance_service_js_1.CertificateIssuanceService.issueForApplication({
                applicationId: application._id.toString(),
                actorRole: "SYSTEM",
                actorEmail: application.email,
                ipAddress: req.ip || "127.0.0.1",
                userAgent: req.headers["user-agent"] || "Unknown",
            });
        }
        catch {
            // Payment stays captured; status is marked generation_failed for safe retry
        }
    }
    const refreshedApp = await certificate_application_model_js_1.CertificateApplication.findById(application._id).lean();
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
        application: refreshedApp,
        payment: paymentRecord,
        certificate,
    }, certificate
        ? "Payment verified and certificate generated successfully!"
        : "Payment verified successfully."));
});
/**
 * POST /api/v1/public/certificates/payment-failed
 */
exports.recordCertificatePaymentFailure = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.certificatePaymentFailedSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, "Invalid failure payload.");
    }
    const { applicationId, razorpayOrderId, razorpayPaymentId, reason, status } = parsed.data;
    const application = await certificate_application_model_js_1.CertificateApplication.findById(applicationId);
    if (!application || application.isDeleted) {
        throw new api_error_js_1.ApiError(404, "Application not found.");
    }
    if (application.paymentStatus === "captured") {
        return res.status(200).json(new api_response_js_1.ApiResponse(200, { application }, "Payment already captured."));
    }
    if (razorpayOrderId) {
        await certificate_payment_model_js_1.CertificatePayment.findOneAndUpdate({ razorpayOrderId, applicationId: application._id, status: { $ne: "captured" } }, {
            $set: {
                status,
                razorpayPaymentId: razorpayPaymentId || undefined,
                failureReason: reason || `Checkout ${status}`,
                failedAt: new Date(),
                verificationStatus: "failed",
            },
        });
    }
    application.paymentStatus = status;
    application.status = status === "cancelled" ? "cancelled" : "payment_pending";
    await application.save();
    (0, email_service_js_1.sendCertificatePaymentFailedEmail)({
        email: application.email,
        name: application.fullName,
        applicationReference: application.applicationReference,
        reason,
    }).catch(() => { });
    res.status(200).json(new api_response_js_1.ApiResponse(200, { application }, "Payment status recorded."));
});
/**
 * POST /api/v1/public/certificates/webhook/razorpay
 * Raw-body HMAC-SHA256 verified webhook handler with idempotency.
 */
exports.handleCertificateRazorpayWebhook = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const signature = String(req.headers["x-razorpay-signature"] || "");
    const rawBody = req.rawBody || JSON.stringify(req.body);
    if (!razorpay_service_js_1.RazorpayService.verifyWebhookSignature(rawBody, signature)) {
        throw new api_error_js_1.ApiError(400, "Invalid Razorpay webhook signature.");
    }
    const event = req.body;
    const eventId = String(req.headers["x-razorpay-event-id"] || event?.payload?.payment?.entity?.id + ":" + event?.event);
    const eventType = String(event?.event || "");
    // Idempotency check
    const existingEvent = await certificate_webhook_event_model_js_1.CertificateWebhookEvent.findOne({ eventId });
    if (existingEvent) {
        return res.status(200).json({ status: "ok", duplicate: true });
    }
    const paymentEntity = event?.payload?.payment?.entity;
    const orderId = paymentEntity?.order_id ? String(paymentEntity.order_id) : undefined;
    const paymentId = paymentEntity?.id ? String(paymentEntity.id) : undefined;
    try {
        if (eventType === "payment.captured" && orderId && paymentId) {
            const paymentRecord = await certificate_payment_model_js_1.CertificatePayment.findOne({ razorpayOrderId: orderId });
            if (paymentRecord &&
                ["created", "pending", "authorized", "failed"].includes(paymentRecord.status)) {
                const amount = Number(paymentEntity.amount || 0);
                const replayCheck = await certificate_payment_model_js_1.CertificatePayment.findOne({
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
                    const application = await certificate_application_model_js_1.CertificateApplication.findById(paymentRecord.applicationId);
                    if (application &&
                        !["captured", "refunded", "partially_refunded"].includes(application.paymentStatus)) {
                        application.paymentStatus = "captured";
                        application.status = "paid";
                        await application.save();
                        const service = await certificate_service_model_js_1.CertificateService.findById(application.serviceId);
                        const category = await certificate_category_model_js_1.CertificateCategory.findById(application.categoryId);
                        if (service?.instantIssuance &&
                            category?.allowsInstantIssuance &&
                            application.eligibilityVerified) {
                            await certificate_issuance_service_js_1.CertificateIssuanceService.issueForApplication({
                                applicationId: application._id.toString(),
                                actorRole: "WEBHOOK",
                                actorEmail: application.email,
                            }).catch(() => { });
                        }
                    }
                }
            }
        }
        else if (eventType === "payment.failed" && orderId) {
            // Never overwrite captured or refunded states with a delayed failed webhook
            await certificate_payment_model_js_1.CertificatePayment.findOneAndUpdate({ razorpayOrderId: orderId, status: { $in: ["created", "pending", "authorized"] } }, {
                $set: {
                    status: "failed",
                    razorpayPaymentId: paymentId,
                    failureReason: paymentEntity?.error_description || "Payment failed via webhook",
                    failedAt: new Date(),
                    verificationStatus: "failed",
                },
                $addToSet: { webhookEventIds: eventId },
            });
        }
        else if (eventType === "refund.processed" && paymentId) {
            const refundEntity = event?.payload?.refund?.entity;
            const refundAmount = Number(refundEntity?.amount || 0);
            const paymentRecord = await certificate_payment_model_js_1.CertificatePayment.findOne({ razorpayPaymentId: paymentId });
            if (paymentRecord && refundAmount > 0) {
                const totalRefunded = Math.min(paymentRecord.amountPaise, (paymentRecord.refundAmountPaise || 0) + refundAmount);
                const isPartial = totalRefunded < paymentRecord.amountPaise;
                paymentRecord.status = isPartial ? "partially_refunded" : "refunded";
                paymentRecord.refundId = refundEntity?.id || paymentRecord.refundId;
                paymentRecord.refundAmountPaise = totalRefunded;
                paymentRecord.refundedAt = new Date();
                if (!paymentRecord.webhookEventIds.includes(eventId)) {
                    paymentRecord.webhookEventIds.push(eventId);
                }
                await paymentRecord.save();
                await certificate_application_model_js_1.CertificateApplication.findByIdAndUpdate(paymentRecord.applicationId, {
                    $set: {
                        paymentStatus: paymentRecord.status,
                        status: isPartial ? "paid" : "refunded",
                    },
                });
            }
        }
        await certificate_webhook_event_model_js_1.CertificateWebhookEvent.create({
            eventId,
            eventType,
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentId,
            payload: event,
            status: "processed",
        });
        res.status(200).json({ status: "ok" });
    }
    catch (err) {
        await certificate_webhook_event_model_js_1.CertificateWebhookEvent.create({
            eventId,
            eventType,
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentId,
            payload: event,
            status: "failed",
            error: err?.message,
        }).catch(() => { });
        throw err;
    }
});
/**
 * GET /api/v1/public/certificates/verify/:certificateNumber
 * Privacy-safe public verification endpoint.
 */
exports.verifyPublicCertificate = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const certNumber = String(req.params.certificateNumber || "").trim().toUpperCase();
    if (!certNumber) {
        throw new api_error_js_1.ApiError(400, "Certificate number is required.");
    }
    const cert = await certificate_model_js_1.Certificate.findOne({ certificateNumber: certNumber }).lean();
    if (!cert) {
        return res.status(404).json(new api_response_js_1.ApiResponse(404, { verificationStatus: "not_found", certificateNumber: certNumber }, "Certificate not found in Nuvexora registry."));
    }
    let effectiveStatus = cert.status;
    if (cert.status === "valid" && cert.expiryDate && new Date(cert.expiryDate) < new Date()) {
        effectiveStatus = "expired";
    }
    // Strictly return ONLY public non-sensitive fields
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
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
    }, "Certificate verification completed"));
});
/**
 * POST /api/v1/public/certificates/guest-lookup
 * Secure guest access using applicationReference + guestAccessToken.
 */
exports.guestApplicationLookup = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.guestLookupSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, "Application reference and access token are required.");
    }
    const tokenHash = sha256Hex(parsed.data.guestAccessToken);
    const application = await certificate_application_model_js_1.CertificateApplication.findOne({
        applicationReference: parsed.data.applicationReference.toUpperCase(),
        guestAccessTokenHash: tokenHash,
        isDeleted: false,
    })
        .populate("categoryId", "name code")
        .populate("serviceId", "title courseName")
        .lean();
    if (!application) {
        throw new api_error_js_1.ApiError(404, "Invalid application reference or access token.");
    }
    const [payments, certificate] = await Promise.all([
        certificate_payment_model_js_1.CertificatePayment.find({ applicationId: application._id }).sort({ createdAt: -1 }).lean(),
        application.certificateId ? certificate_model_js_1.Certificate.findById(application.certificateId).lean() : null,
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { application, payments, certificate }, "Application details retrieved"));
});
/**
 * GET /api/v1/public/certificates/download/:applicationId
 * Downloads issued certificate PDF for valid guestAccessToken OR authenticated owner.
 */
exports.downloadGuestCertificatePdf = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const applicationId = String(req.params.applicationId || "");
    const guestToken = String(req.query.token || req.headers["x-guest-token"] || "");
    const userId = tryExtractOptionalUserId(req);
    const application = await certificate_application_model_js_1.CertificateApplication.findById(applicationId).select("+guestAccessTokenHash");
    if (!application || application.isDeleted) {
        throw new api_error_js_1.ApiError(404, "Application not found.");
    }
    const isOwnerByUser = userId && application.userId && application.userId.toString() === userId;
    const isOwnerByToken = guestToken && sha256Hex(guestToken) === application.guestAccessTokenHash;
    if (!isOwnerByUser && !isOwnerByToken) {
        throw new api_error_js_1.ApiError(403, "Unauthorized to download this certificate.");
    }
    if (!application.certificateId) {
        throw new api_error_js_1.ApiError(404, "Certificate has not been issued yet.");
    }
    const cert = await certificate_model_js_1.Certificate.findById(application.certificateId);
    if (!cert) {
        throw new api_error_js_1.ApiError(404, "Issued certificate record not found.");
    }
    const absPath = (0, certificate_storage_helper_js_1.resolvePrivateCertificateFile)(cert.pdfStoragePath);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${cert.pdfFileName}"`);
    fs_1.default.createReadStream(absPath).pipe(res);
});
/**
 * POST /api/v1/public/certificates/correction-request
 */
exports.submitGuestCorrectionRequest = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.correctionRequestSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid correction request.");
    }
    const { certificateId, guestAccessToken, requestedFields, reason } = parsed.data;
    const userId = tryExtractOptionalUserId(req);
    const cert = await certificate_model_js_1.Certificate.findById(certificateId);
    if (!cert) {
        throw new api_error_js_1.ApiError(404, "Certificate not found.");
    }
    const application = await certificate_application_model_js_1.CertificateApplication.findById(cert.applicationId).select("+guestAccessTokenHash");
    if (!application) {
        throw new api_error_js_1.ApiError(404, "Application not found.");
    }
    const isOwnerByUser = userId && application.userId && application.userId.toString() === userId;
    const isOwnerByToken = guestAccessToken && sha256Hex(guestAccessToken) === application.guestAccessTokenHash;
    if (!isOwnerByUser && !isOwnerByToken) {
        throw new api_error_js_1.ApiError(403, "Unauthorized to request corrections for this certificate.");
    }
    const correction = await certificate_correction_request_model_js_1.CertificateCorrectionRequest.create({
        certificateId: cert._id,
        applicationId: application._id,
        certificateNumber: cert.certificateNumber,
        applicantEmail: application.email,
        userId: application.userId,
        requestedFields,
        reason,
        status: "pending",
    });
    res.status(201).json(new api_response_js_1.ApiResponse(201, { correction }, "Correction request submitted for admin review."));
});
