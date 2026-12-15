"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = require("express-rate-limit");
const career_assistance_public_controller_js_1 = require("../controllers/career-assistance-public.controller.js");
const career_assistance_storage_helper_js_1 = require("../helpers/career-assistance-storage.helper.js");
const router = (0, express_1.Router)();
const publicReadLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        statusCode: 429,
        message: "Too many requests. Please wait a few minutes.",
    },
});
const publicWriteLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        statusCode: 429,
        message: "Too many registration or payment attempts. Please try again shortly.",
    },
});
const paymentActionLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        statusCode: 429,
        message: "Too many payment attempts. Please wait a few minutes before retrying.",
    },
});
router.get("/config", publicReadLimiter, career_assistance_public_controller_js_1.getCareerAssistancePublicConfig);
router.post("/draft", publicWriteLimiter, career_assistance_storage_helper_js_1.careerAssistanceUploadMiddleware.single("resume"), career_assistance_public_controller_js_1.saveCareerAssistanceDraft);
router.post("/create-order", paymentActionLimiter, career_assistance_public_controller_js_1.createCareerAssistanceOrder);
router.post("/verify-payment", paymentActionLimiter, career_assistance_public_controller_js_1.verifyCareerAssistancePayment);
router.post("/payment-failed", paymentActionLimiter, career_assistance_public_controller_js_1.recordCareerAssistancePaymentFailure);
router.get("/status/:registrationReference", publicReadLimiter, career_assistance_public_controller_js_1.getCareerAssistanceRegistrationStatus);
router.post("/data-deletion-request", publicWriteLimiter, career_assistance_public_controller_js_1.submitDataDeletionRequest);
// Dedicated Razorpay Webhook (authenticated by rawBody HMAC-SHA256 signature)
router.post("/webhook/razorpay", career_assistance_public_controller_js_1.handleRazorpayWebhook);
exports.default = router;
