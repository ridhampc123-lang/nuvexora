export const CAREER_ASSISTANCE_FEE_INR = 299;
export const CAREER_ASSISTANCE_FEE_PAISE = 29900;
export const CAREER_ASSISTANCE_CURRENCY = "INR";
export const CAREER_ASSISTANCE_PROGRAM_NAME = "Career Assistance Program";

export const CAREER_STATUS_OPTIONS = [
  "Student",
  "Fresher",
  "Currently Employed",
  "Unemployed",
  "Looking for Career Change",
] as const;

export type CareerStatusOption = (typeof CAREER_STATUS_OPTIONS)[number];

export const CAREER_CHALLENGE_OPTIONS = [
  "Resume is not getting shortlisted.",
  "Difficulty clearing HR interviews.",
  "Technical interview difficulties.",
  "Weak communication skills.",
  "Lack of practical project experience.",
  "Lack of portfolio or GitHub projects.",
  "Unable to identify suitable job opportunities.",
  "Confused about career direction.",
  "Other.",
] as const;

export const SUBMISSION_STATUSES = [
  "DRAFT",
  "PENDING_PAYMENT",
  "SUBMITTED",
  "CANCELLED",
] as const;

export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "NOT_STARTED",
  "ORDER_CREATED",
  "PAYMENT_PENDING",
  "PAYMENT_FAILED",
  "PAYMENT_VERIFIED",
  "REFUND_PENDING",
  "REFUNDED",
] as const;

export type CareerAssistancePaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const GUIDANCE_WORKFLOW_STATUSES = [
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
] as const;

export type GuidanceWorkflowStatus = (typeof GUIDANCE_WORKFLOW_STATUSES)[number];

export const VERIFIED_GUIDANCE_WORKFLOW_STATUSES = [
  "PAYMENT_VERIFIED",
  "NEW_REGISTRATION",
  "CONTACT_PENDING",
  "CONTACTED",
  "ASSESSMENT_PENDING",
  "ASSESSMENT_COMPLETED",
  "GUIDANCE_IN_PROGRESS",
  "GUIDANCE_COMPLETED",
  "CLOSED",
] as const;

export const LEAD_FOLLOW_UP_STATUSES = [
  "NEW_LEAD",
  "FOLLOW_UP_PENDING",
  "CALLED_EXPLAINED",
  "CALLBACK_SCHEDULED",
  "INTERESTED_WILL_PAY",
  "NOT_INTERESTED",
  "UNREACHABLE",
  "CONVERTED_TO_PAID",
] as const;

export type LeadFollowUpStatus = (typeof LEAD_FOLLOW_UP_STATUSES)[number];
