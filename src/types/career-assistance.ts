export type CareerStatusOption =
  | "Student"
  | "Fresher"
  | "Currently Employed"
  | "Unemployed"
  | "Looking for Career Change";

export type SubmissionStatus = "DRAFT" | "PENDING_PAYMENT" | "SUBMITTED" | "CANCELLED";

export type CareerAssistancePaymentStatus =
  | "NOT_STARTED"
  | "ORDER_CREATED"
  | "PAYMENT_PENDING"
  | "PAYMENT_FAILED"
  | "PAYMENT_VERIFIED"
  | "REFUND_PENDING"
  | "REFUNDED";

export type GuidanceWorkflowStatus =
  | "AWAITING_PAYMENT"
  | "PAYMENT_VERIFIED"
  | "NEW_REGISTRATION"
  | "CONTACT_PENDING"
  | "CONTACTED"
  | "ASSESSMENT_PENDING"
  | "ASSESSMENT_COMPLETED"
  | "GUIDANCE_IN_PROGRESS"
  | "GUIDANCE_COMPLETED"
  | "CLOSED";

export const VERIFIED_WORKFLOW_STATUSES: GuidanceWorkflowStatus[] = [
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

export const WORKFLOW_STATUS_LABELS: Record<GuidanceWorkflowStatus, string> = {
  AWAITING_PAYMENT: "Awaiting Payment",
  PAYMENT_VERIFIED: "Payment Verified",
  NEW_REGISTRATION: "New Registration",
  CONTACT_PENDING: "Contact Pending",
  CONTACTED: "Contacted",
  ASSESSMENT_PENDING: "Assessment Pending",
  ASSESSMENT_COMPLETED: "Assessment Completed",
  GUIDANCE_IN_PROGRESS: "Guidance In Progress",
  GUIDANCE_COMPLETED: "Guidance Completed",
  CLOSED: "Closed",
};

export const PAYMENT_STATUS_LABELS: Record<CareerAssistancePaymentStatus, string> = {
  NOT_STARTED: "Not Started",
  ORDER_CREATED: "Order Created",
  PAYMENT_PENDING: "Payment Pending",
  PAYMENT_FAILED: "Payment Failed",
  PAYMENT_VERIFIED: "Payment Verified",
  REFUND_PENDING: "Refund Pending",
  REFUNDED: "Refunded",
};

export type LeadFollowUpStatus =
  | "NEW_LEAD"
  | "FOLLOW_UP_PENDING"
  | "CALLED_EXPLAINED"
  | "CALLBACK_SCHEDULED"
  | "INTERESTED_WILL_PAY"
  | "NOT_INTERESTED"
  | "UNREACHABLE"
  | "CONVERTED_TO_PAID";

export const UNPAID_LEAD_FOLLOW_UP_OPTIONS: LeadFollowUpStatus[] = [
  "NEW_LEAD",
  "FOLLOW_UP_PENDING",
  "CALLED_EXPLAINED",
  "CALLBACK_SCHEDULED",
  "INTERESTED_WILL_PAY",
  "NOT_INTERESTED",
  "UNREACHABLE",
];

export const LEAD_FOLLOW_UP_LABELS: Record<LeadFollowUpStatus, string> = {
  NEW_LEAD: "New Unpaid Lead",
  FOLLOW_UP_PENDING: "Follow-up Pending",
  CALLED_EXPLAINED: "Called & Explained",
  CALLBACK_SCHEDULED: "Callback Scheduled",
  INTERESTED_WILL_PAY: "Interested – Will Pay",
  NOT_INTERESTED: "Not Interested",
  UNREACHABLE: "Unreachable / No Answer",
  CONVERTED_TO_PAID: "Converted to Paid",
};

export type DynamicFieldType =
  | "text"
  | "email"
  | "phone"
  | "select"
  | "pills"
  | "multi_select"
  | "textarea"
  | "url"
  | "file_upload";

export interface CareerAssistanceFormFieldConfig {
  fieldKey: string;
  label: string;
  placeholder?: string;
  helperText?: string;
  type: DynamicFieldType;
  required: boolean;
  enabled: boolean;
  isSystemCore?: boolean;
  allowOther?: boolean;
  options: string[];
  order: number;
}

export interface CareerAssistanceFormStepConfig {
  stepId: string;
  title: string;
  subtitle?: string;
  enabled: boolean;
  order: number;
  fields: CareerAssistanceFormFieldConfig[];
}

export interface CareerAssistancePublicConfig {
  programName: string;
  feeInr: number;
  feePaise: number;
  currency: string;
  razorpayConfigured: boolean;
  razorpayMode: "test" | "live" | "unconfigured";
  razorpayKeyId: string | null;
  formSteps?: CareerAssistanceFormStepConfig[];
}

export interface CareerAssistanceFormValues {
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  city: string;
  state: string;
  highestQualification: string;
  collegeUniversity: string;
  passingYear: string;
  currentEducationStatus: string;
  additionalCertifications: string;
  careerStatus: CareerStatusOption;
  desiredRole: string;
  preferredIndustry: string;
  experience: string;
  currentEmploymentStatus: string;
  technicalSkills: string[];
  programmingLanguages: string[];
  frameworksTechnologies: string[];
  nonTechnicalSkills: string[];
  relevantTools: string[];
  careerChallenges: string[];
  careerProblemDescription: string;
  expectedGuidance: string;
  dynamicAnswers?: Record<string, any>;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  consentRecords: {
    privacyPolicyAccepted: boolean;
    termsAccepted: boolean;
    programTermsAccepted: boolean;
    refundPolicyAccepted: boolean;
    contactConsentAccepted: boolean;
  };
}

export interface PublicRegistrationSummary {
  registrationId: string;
  registrationReference: string;
  accessToken?: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  desiredRole: string;
  careerStatus: CareerStatusOption;
  hasResume: boolean;
  resumeName: string | null;
  submissionStatus: SubmissionStatus;
  paymentStatus: CareerAssistancePaymentStatus;
  currentWorkflowStatus: GuidanceWorkflowStatus;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  amountInr: number;
  currency: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface RazorpayOrderCheckoutData {
  orderId: string;
  amount: number;
  amountInr: number;
  currency: string;
  keyId: string;
  registrationId: string;
  registrationReference: string;
  programName: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
}

export interface CareerAssistanceRegistrationItem {
  _id: string;
  registrationReference: string;
  fullName: string;
  email: string;
  phone: string;
  whatsapp?: string;
  city: string;
  state: string;
  education: {
    highestQualification: string;
    collegeUniversity?: string;
    passingYear?: string;
    currentEducationStatus?: string;
    additionalCertifications?: string;
  };
  qualification: string;
  passingYear?: string;
  careerStatus: CareerStatusOption;
  desiredRole: string;
  preferredIndustry?: string;
  experience?: string;
  currentEmploymentStatus?: string;
  technicalSkills: string[];
  programmingLanguages: string[];
  frameworksTechnologies: string[];
  nonTechnicalSkills: string[];
  relevantTools: string[];
  careerChallenges: string[];
  careerProblemDescription: string;
  expectedGuidance?: string;
  dynamicAnswers?: Record<string, any>;
  resumeFileReference?: {
    fileId: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    uploadedAt: string;
  } | null;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  consentRecords: {
    privacyPolicyAccepted: boolean;
    termsAccepted: boolean;
    programTermsAccepted: boolean;
    refundPolicyAccepted: boolean;
    contactConsentAccepted: boolean;
    consentedAt?: string;
  };
  submissionStatus: SubmissionStatus;
  paymentStatus: CareerAssistancePaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  verifiedAt?: string;
  duplicatePaymentFlag: boolean;
  assignedEmployeeId?: {
    _id: string;
    name: string;
    email: string;
    employeeId: string;
    designation: string;
    department?: string;
  } | null;
  assignedUserId?: {
    _id: string;
    name: string;
    email: string;
    role: string;
  } | null;
  assignedAt?: string;
  currentWorkflowStatus: GuidanceWorkflowStatus;
  lastCompletedStep?: number;
  lastStepTitle?: string;
  isPartialDraft?: boolean;
  leadFollowUpStatus?: LeadFollowUpStatus;
  contactHistory: Array<{
    _id: string;
    channel: "whatsapp" | "email" | "phone" | "meeting";
    summary: string;
    outcome?: string;
    nextFollowUpDate?: string | null;
    contactedBy: { name: string; email?: string };
    contactedAt: string;
  }>;
  internalNotes: Array<{
    _id: string;
    note: string;
    authorName: string;
    authorRole: string;
    createdAt: string;
  }>;
  refundRequest?: {
    status: "none" | "requested" | "approved" | "processing" | "refunded" | "rejected";
    reason?: string;
    adminRemarks?: string;
  };
  dataDeletionRequestedAt?: string;
  dataDeletionReason?: string;
  isAnonymized?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CareerAssistancePaymentRecord {
  _id: string;
  registrationId:
    | string
    | {
        _id: string;
        fullName: string;
        email: string;
        phone: string;
        registrationReference: string;
        currentWorkflowStatus: GuidanceWorkflowStatus;
      };
  registrationReference: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  amount: number;
  amountInr: number;
  currency: string;
  paymentStatus: CareerAssistancePaymentStatus;
  signatureVerified: boolean;
  verificationMethod?: string;
  transactionReference?: string;
  paymentMethod?: string;
  capturedAt?: string;
  failedReason?: string;
  isDuplicatePayment: boolean;
  reconciliationStatus: "none" | "duplicate_detected" | "refund_initiated" | "refunded" | "resolved";
  refundId?: string;
  refundAmount?: number;
  refundStatus?: string;
  refundedAt?: string;
  refundNotes?: string;
  webhookEvents?: Array<{
    eventId: string;
    event: string;
    receivedAt: string;
    status?: string;
  }>;
  createdAt: string;
}

export interface CareerAssistanceGuidanceRecord {
  _id: string;
  registrationId: string;
  candidateProblem: string;
  assessment: string;
  identifiedProblems: string[];
  identifiedWeaknesses: string[];
  recommendations: string[];
  guidancePlan: string;
  guidanceNotes: string;
  resourcesShared: Array<{
    _id: string;
    title: string;
    url?: string;
    category: string;
    notes?: string;
    sharedBy: { name: string };
    sharedAt: string;
  }>;
  sessionHistory: Array<{
    _id: string;
    sessionDate: string;
    mode: "video_call" | "phone_call" | "whatsapp" | "email_review";
    summary: string;
    outcome: string;
    nextFollowUpDate?: string | null;
    recordedBy: { name: string };
    recordedAt: string;
  }>;
  progress: number;
  completionStatus: "not_started" | "in_progress" | "completed";
  updatedAt: string;
}

export interface CareerAssistanceActivityRecord {
  _id: string;
  registrationId: string;
  action: string;
  performedBy: {
    name: string;
    role: string;
    source: string;
  };
  notes?: string;
  timestamp: string;
}

export interface CareerAssistanceDashboardData {
  stats: {
    totalRegistrations: number;
    verifiedPaidRegistrations: number;
    pendingPayments: number;
    failedPayments: number;
    contactPending: number;
    contactedCandidates: number;
    assessmentStage: number;
    guidanceInProgress: number;
    activeGuidanceCases: number;
    completedCases: number;
    duplicateFlaggedCount: number;
    actualRevenueInr: number | null;
    capturedPaymentRecords: number;
  };
  razorpayStatus: {
    configured: boolean;
    mode: "test" | "live" | "unconfigured";
    keyId: string | null;
    webhookConfigured: boolean;
  };
}
