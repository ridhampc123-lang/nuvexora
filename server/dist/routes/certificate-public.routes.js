"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = require("express-rate-limit");
const certificate_public_controller_js_1 = require("../controllers/certificate-public.controller.js");
const certificate_storage_helper_js_1 = require("../helpers/certificate-storage.helper.js");
const router = (0, express_1.Router)();
const publicReadLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 150,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, statusCode: 429, message: "Too many requests. Please wait a few minutes." },
});
const verifyLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, statusCode: 429, message: "Too many verification attempts. Please try again later." },
});
const publicWriteLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, statusCode: 429, message: "Too many application or payment attempts." },
});
router.get("/catalog", publicReadLimiter, certificate_public_controller_js_1.getCertificateCatalog);
router.post("/apply", publicWriteLimiter, certificate_storage_helper_js_1.certificateUploadMiddleware.any(), certificate_public_controller_js_1.submitCertificateApplication);
router.post("/create-order", publicWriteLimiter, certificate_public_controller_js_1.createCertificateOrder);
router.post("/verify-payment", publicWriteLimiter, certificate_public_controller_js_1.verifyCertificatePayment);
router.post("/payment-failed", publicWriteLimiter, certificate_public_controller_js_1.recordCertificatePaymentFailure);
router.post("/webhook/razorpay", certificate_public_controller_js_1.handleCertificateRazorpayWebhook);
router.get("/verify/:certificateNumber", verifyLimiter, certificate_public_controller_js_1.verifyPublicCertificate);
router.post("/guest-lookup", publicWriteLimiter, certificate_public_controller_js_1.guestApplicationLookup);
router.get("/download/:applicationId", publicReadLimiter, certificate_public_controller_js_1.downloadGuestCertificatePdf);
router.post("/correction-request", publicWriteLimiter, certificate_public_controller_js_1.submitGuestCorrectionRequest);
exports.default = router;
