import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  createCertificateOrder,
  downloadGuestCertificatePdf,
  getCertificateCatalog,
  guestApplicationLookup,
  handleCertificateRazorpayWebhook,
  recordCertificatePaymentFailure,
  submitCertificateApplication,
  submitGuestCorrectionRequest,
  verifyCertificatePayment,
  verifyPublicCertificate,
} from "../controllers/certificate-public.controller.js";
import { certificateUploadMiddleware } from "../helpers/certificate-storage.helper.js";

const router = Router();

const publicReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, statusCode: 429, message: "Too many requests. Please wait a few minutes." },
});

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, statusCode: 429, message: "Too many verification attempts. Please try again later." },
});

const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, statusCode: 429, message: "Too many application or payment attempts." },
});

router.get("/catalog", publicReadLimiter, getCertificateCatalog);
router.post(
  "/apply",
  publicWriteLimiter,
  certificateUploadMiddleware.any(),
  submitCertificateApplication
);
router.post("/create-order", publicWriteLimiter, createCertificateOrder);
router.post("/verify-payment", publicWriteLimiter, verifyCertificatePayment);
router.post("/payment-failed", publicWriteLimiter, recordCertificatePaymentFailure);
router.post("/webhook/razorpay", handleCertificateRazorpayWebhook);

router.get("/verify/:certificateNumber", verifyLimiter, verifyPublicCertificate);
router.post("/guest-lookup", publicWriteLimiter, guestApplicationLookup);
router.get("/download/:applicationId", publicReadLimiter, downloadGuestCertificatePdf);
router.post("/correction-request", publicWriteLimiter, submitGuestCorrectionRequest);

export default router;
