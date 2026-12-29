"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = require("express-rate-limit");
const public_controller_js_1 = require("../controllers/public.controller.js");
const pricing_controller_js_1 = require("../controllers/pricing.controller.js");
const case_study_controller_js_1 = require("../controllers/case-study.controller.js");
const recruitment_controller_js_1 = require("../controllers/recruitment.controller.js");
const recruitment_storage_helper_js_1 = require("../helpers/recruitment-storage.helper.js");
const career_assistance_public_routes_js_1 = __importDefault(require("./career-assistance-public.routes.js"));
const certificate_public_routes_js_1 = __importDefault(require("./certificate-public.routes.js"));
const router = (0, express_1.Router)();
const publicApplyFetchLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, statusCode: 429, message: "Too many requests. Please wait a few minutes." },
});
const publicApplySubmitLimiter = (0, express_rate_limit_1.rateLimit)({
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
router.get("/homepage", public_controller_js_1.getHomepageData);
router.get("/portfolio", public_controller_js_1.getPublicPortfolio);
router.get("/case-studies", case_study_controller_js_1.getPublicCaseStudies);
router.get("/case-studies/:slug", case_study_controller_js_1.getPublicCaseStudyBySlug);
router.get("/pricing", pricing_controller_js_1.getPublicPricing);
router.get("/currencies", pricing_controller_js_1.getPublicCurrencies);
router.post("/meetings/book", public_controller_js_1.bookMeeting);
router.post("/newsletter/subscribe", public_controller_js_1.subscribeNewsletter);
// Public Dynamic Recruitment Endpoints
router.get("/careers", publicApplyFetchLimiter, recruitment_controller_js_1.getPublicCareersList);
router.get("/apply/:token", publicApplyFetchLimiter, recruitment_controller_js_1.getPublicJobFormByToken);
router.post("/apply/:token", publicApplySubmitLimiter, recruitment_storage_helper_js_1.recruitmentUploadMiddleware.any(), recruitment_controller_js_1.submitPublicJobApplication);
// Public Career Assistance Program & Razorpay Endpoints
router.use("/career-assistance", career_assistance_public_routes_js_1.default);
// Public Certificate Application, Razorpay & Verification Endpoints
router.use("/certificates", certificate_public_routes_js_1.default);
exports.default = router;
