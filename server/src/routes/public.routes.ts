import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { getHomepageData, bookMeeting, subscribeNewsletter, getPublicPortfolio } from "../controllers/public.controller.js";
import { getPublicPricing, getPublicCurrencies } from "../controllers/pricing.controller.js";
import { getPublicCaseStudies, getPublicCaseStudyBySlug } from "../controllers/case-study.controller.js";
import {
  getPublicCareersList,
  getPublicJobFormByToken,
  submitPublicJobApplication,
} from "../controllers/recruitment.controller.js";
import { recruitmentUploadMiddleware } from "../helpers/recruitment-storage.helper.js";
import careerAssistancePublicRoutes from "./career-assistance-public.routes.js";
import certificatePublicRoutes from "./certificate-public.routes.js";

const router = Router();

const publicApplyFetchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, statusCode: 429, message: "Too many requests. Please wait a few minutes." },
});

const publicApplySubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    statusCode: 429,
    message: "Too many application attempts from this network. Please try again later.",
  },
});

router.get("/homepage", getHomepageData);
router.get("/portfolio", getPublicPortfolio);
router.get("/case-studies", getPublicCaseStudies);
router.get("/case-studies/:slug", getPublicCaseStudyBySlug);
router.get("/pricing", getPublicPricing);
router.get("/currencies", getPublicCurrencies);
router.post("/meetings/book", bookMeeting);
router.post("/newsletter/subscribe", subscribeNewsletter);

// Public Dynamic Recruitment Endpoints
router.get("/careers", publicApplyFetchLimiter, getPublicCareersList);
router.get("/apply/:token", publicApplyFetchLimiter, getPublicJobFormByToken);
router.post(
  "/apply/:token",
  publicApplySubmitLimiter,
  recruitmentUploadMiddleware.any(),
  submitPublicJobApplication
);

// Public Career Assistance Program & Razorpay Endpoints
router.use("/career-assistance", careerAssistancePublicRoutes);

// Public Certificate Application, Razorpay & Verification Endpoints
router.use("/certificates", certificatePublicRoutes);

export default router;
