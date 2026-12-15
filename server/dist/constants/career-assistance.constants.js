"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LEAD_FOLLOW_UP_STATUSES = exports.VERIFIED_GUIDANCE_WORKFLOW_STATUSES = exports.GUIDANCE_WORKFLOW_STATUSES = exports.PAYMENT_STATUSES = exports.SUBMISSION_STATUSES = exports.CAREER_CHALLENGE_OPTIONS = exports.CAREER_STATUS_OPTIONS = exports.CAREER_ASSISTANCE_PROGRAM_NAME = exports.CAREER_ASSISTANCE_CURRENCY = exports.CAREER_ASSISTANCE_FEE_PAISE = exports.CAREER_ASSISTANCE_FEE_INR = void 0;
exports.CAREER_ASSISTANCE_FEE_INR = 299;
exports.CAREER_ASSISTANCE_FEE_PAISE = 29900;
exports.CAREER_ASSISTANCE_CURRENCY = "INR";
exports.CAREER_ASSISTANCE_PROGRAM_NAME = "Career Assistance Program";
exports.CAREER_STATUS_OPTIONS = [
    "Student",
    "Fresher",
    "Currently Employed",
    "Unemployed",
    "Looking for Career Change",
];
exports.CAREER_CHALLENGE_OPTIONS = [
    "Resume is not getting shortlisted.",
    "Difficulty clearing HR interviews.",
    "Technical interview difficulties.",
    "Weak communication skills.",
    "Lack of practical project experience.",
    "Lack of portfolio or GitHub projects.",
    "Unable to identify suitable job opportunities.",
    "Confused about career direction.",
    "Other.",
];
exports.SUBMISSION_STATUSES = [
    "DRAFT",
    "PENDING_PAYMENT",
    "SUBMITTED",
    "CANCELLED",
];
exports.PAYMENT_STATUSES = [
    "NOT_STARTED",
    "ORDER_CREATED",
    "PAYMENT_PENDING",
    "PAYMENT_FAILED",
    "PAYMENT_VERIFIED",
    "REFUND_PENDING",
    "REFUNDED",
];
exports.GUIDANCE_WORKFLOW_STATUSES = [
    "AWAITING_PAYMENT",
    "PAYMENT_VERIFIED",
    "NEW_REGISTRATION",
    "CONTACT_PENDING",
    "CONTACTED",
    "ASSESSMENT_PENDING",
    "ASSESSMENT_COMPLETED",
    "GUIDANCE_IN_PROGRESS",
    "GUIDANCE_COMPLETED",
    "CLOSED",
];
exports.VERIFIED_GUIDANCE_WORKFLOW_STATUSES = [
    "PAYMENT_VERIFIED",
    "NEW_REGISTRATION",
    "CONTACT_PENDING",
    "CONTACTED",
    "ASSESSMENT_PENDING",
    "ASSESSMENT_COMPLETED",
    "GUIDANCE_IN_PROGRESS",
    "GUIDANCE_COMPLETED",
    "CLOSED",
];
exports.LEAD_FOLLOW_UP_STATUSES = [
    "NEW_LEAD",
    "FOLLOW_UP_PENDING",
    "CALLED_EXPLAINED",
    "CALLBACK_SCHEDULED",
    "INTERESTED_WILL_PAY",
    "NOT_INTERESTED",
    "UNREACHABLE",
    "CONVERTED_TO_PAID",
];
