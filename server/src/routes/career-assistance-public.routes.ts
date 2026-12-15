import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  createCareerAssistanceOrder,
  getCareerAssistancePublicConfig,
  getCareerAssistanceRegistrationStatus,
  handleRazorpayWebhook,
  recordCareerAssistancePaymentFailure,
  saveCareerAssistanceDraft,
  submitDataDeletionRequest,
  verifyCareerAssistancePayment,
} from "../controllers/career-assistance-public.controller.js";
import { careerAssistanceUploadMiddleware } from "../helpers/career-assistance-storage.helper.js";

const router = Router();

const publicReadLimiter = rateLimit({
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

const publicWriteLimiter = rateLimit({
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

const paymentActionLimiter = rateLimit({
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

router.get("/config", publicReadLimiter, getCareerAssistancePublicConfig);
router.post(
  "/draft",
  publicWriteLimiter,
  careerAssistanceUploadMiddleware.single("resume"),
  saveCareerAssistanceDraft
);
router.post("/create-order", paymentActionLimiter, createCareerAssistanceOrder);
router.post("/verify-payment", paymentActionLimiter, verifyCareerAssistancePayment);
router.post("/payment-failed", paymentActionLimiter, recordCareerAssistancePaymentFailure);
router.get("/status/:registrationReference", publicReadLimiter, getCareerAssistanceRegistrationStatus);
router.post("/data-deletion-request", publicWriteLimiter, submitDataDeletionRequest);

// Dedicated Razorpay Webhook (authenticated by rawBody HMAC-SHA256 signature)
router.post("/webhook/razorpay", handleRazorpayWebhook);

export default router;
