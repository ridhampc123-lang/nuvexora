import { apiClient } from "./api-client";
import type {
  CareerAssistanceDashboardData,
  CareerAssistanceFormStepConfig,
  CareerAssistanceFormValues,
  GuidanceWorkflowStatus,
  LeadFollowUpStatus,
  PublicRegistrationSummary,
  RazorpayOrderCheckoutData,
  CareerAssistancePublicConfig,
} from "@/types/career-assistance";

export const getCareerAssistanceErrorMessage = (err: unknown, fallback: string): string => {
  if (err && typeof err === "object") {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    if (maybeAxios.response?.data?.message) return maybeAxios.response.data.message;
    if (maybeAxios.message) return maybeAxios.message;
  }
  return fallback;
};

// ============================================================================
// PUBLIC CANDIDATE & RAZORPAY API
// ============================================================================

export const getCareerAssistancePublicConfig = async (): Promise<CareerAssistancePublicConfig> => {
  const { data } = await apiClient.get("/public/career-assistance/config");
  return data.data;
};

export const saveCareerAssistanceDraft = async (params: {
  values: CareerAssistanceFormValues;
  resumeFile?: File | null;
  registrationId?: string;
  accessToken?: string;
  formStartedAt?: number;
  website?: string;
  lastCompletedStep?: number;
  lastStepTitle?: string;
  isPartialDraft?: boolean;
}): Promise<PublicRegistrationSummary> => {
  const payload = {
    ...params.values,
    registrationId: params.registrationId,
    accessToken: params.accessToken,
    formStartedAt: params.formStartedAt,
    website: params.website || "",
    lastCompletedStep: params.lastCompletedStep ?? 1,
    lastStepTitle: params.lastStepTitle ?? "",
    isPartialDraft: params.isPartialDraft ?? true,
  };

  if (params.resumeFile) {
    const formData = new FormData();
    formData.append("payload", JSON.stringify(payload));
    formData.append("resume", params.resumeFile);
    const { data } = await apiClient.post("/public/career-assistance/draft", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data.data;
  }

  const { data } = await apiClient.post("/public/career-assistance/draft", payload);
  return data.data;
};

export const createCareerAssistanceOrder = async (params: {
  registrationId: string;
  accessToken: string;
}): Promise<RazorpayOrderCheckoutData> => {
  const { data } = await apiClient.post("/public/career-assistance/create-order", params);
  return data.data;
};

export const verifyCareerAssistancePayment = async (params: {
  registrationId: string;
  accessToken: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<{
  verified: boolean;
  pending?: boolean;
  duplicateDetected?: boolean;
  registration: PublicRegistrationSummary;
}> => {
  const { data } = await apiClient.post("/public/career-assistance/verify-payment", params);
  return data.data;
};

export const recordCareerAssistancePaymentFailure = async (params: {
  registrationId: string;
  accessToken: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  reason?: string;
  status?: "PAYMENT_FAILED" | "PAYMENT_PENDING";
}) => {
  const { data } = await apiClient.post("/public/career-assistance/payment-failed", params);
  return data.data;
};

export const getCareerAssistanceStatus = async (
  registrationReference: string,
  token: string
): Promise<{ registration: PublicRegistrationSummary }> => {
  const { data } = await apiClient.get(
    `/public/career-assistance/status/${encodeURIComponent(registrationReference)}`,
    { params: { token } }
  );
  return data.data;
};

export const submitCareerAssistanceDataDeletionRequest = async (params: {
  registrationReference: string;
  email: string;
  reason: string;
}) => {
  const { data } = await apiClient.post("/public/career-assistance/data-deletion-request", params);
  return data;
};

// ============================================================================
// ADMIN & AUTHORIZED EMPLOYEE API
// ============================================================================

export const getCareerAssistanceDashboard = async (): Promise<CareerAssistanceDashboardData> => {
  const { data } = await apiClient.get("/admin/career-assistance/dashboard");
  return data.data;
};

export const getCareerAssistanceRegistrations = async (
  params: {
    view?: string;
    search?: string;
    paymentStatus?: string;
    workflowStatus?: string;
    leadFollowUpStatus?: string;
    careerStatus?: string;
    assignedEmployeeId?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
  } = {}
) => {
  const { data } = await apiClient.get("/admin/career-assistance/registrations", { params });
  return data.data;
};

export const getCareerAssistanceCandidateProfile = async (id: string) => {
  const { data } = await apiClient.get(`/admin/career-assistance/registrations/${id}`);
  return data.data;
};

export const fetchCareerAssistanceResumeBlob = async (
  id: string,
  fallbackMimeType = "application/pdf"
): Promise<{ blob: Blob; mimeType: string }> => {
  const response = await apiClient.get(`/admin/career-assistance/registrations/${id}/resume?inline=true`, {
    responseType: "blob",
  });
  const contentType =
    (response.headers?.["content-type"] as string | undefined) ||
    response.data?.type ||
    fallbackMimeType;
  return { blob: new Blob([response.data], { type: contentType }), mimeType: contentType };
};

export const downloadCareerAssistanceResume = async (id: string, filename: string) => {
  const response = await apiClient.get(`/admin/career-assistance/registrations/${id}/resume`, {
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename || "candidate-resume.pdf");
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const assignCareerAssistanceEmployee = async ({
  id,
  employeeId,
}: {
  id: string;
  employeeId: string | null;
}) => {
  const { data } = await apiClient.patch(`/admin/career-assistance/registrations/${id}/assign`, {
    employeeId,
  });
  return data.data;
};

export const updateCareerAssistanceWorkflowStatus = async ({
  id,
  status,
  notes,
}: {
  id: string;
  status: GuidanceWorkflowStatus;
  notes?: string;
}) => {
  const { data } = await apiClient.patch(`/admin/career-assistance/registrations/${id}/status`, {
    status,
    notes,
  });
  return data.data;
};

export const updateUnpaidLeadFollowUpStatus = async ({
  id,
  leadFollowUpStatus,
  notes,
}: {
  id: string;
  leadFollowUpStatus: LeadFollowUpStatus;
  notes?: string;
}) => {
  const { data } = await apiClient.patch(
    `/admin/career-assistance/registrations/${id}/lead-status`,
    { leadFollowUpStatus, notes }
  );
  return data.data;
};

export const addCareerAssistanceInternalNote = async ({
  id,
  note,
}: {
  id: string;
  note: string;
}) => {
  const { data } = await apiClient.post(`/admin/career-assistance/registrations/${id}/notes`, {
    note,
  });
  return data.data;
};

export const contactCareerAssistanceCandidate = async ({
  id,
  ...payload
}: {
  id: string;
  channel: "whatsapp" | "email" | "phone" | "meeting";
  summary: string;
  outcome?: string;
  nextFollowUpDate?: string | null;
  emailSubject?: string;
  emailMessage?: string;
}) => {
  const { data } = await apiClient.post(`/admin/career-assistance/registrations/${id}/contact`, payload);
  return data;
};

export const updateCareerAssistanceGuidance = async ({
  id,
  ...payload
}: {
  id: string;
  candidateProblem?: string;
  assessment?: string;
  identifiedProblems?: string[];
  identifiedWeaknesses?: string[];
  recommendations?: string[];
  guidancePlan?: string;
  guidanceNotes?: string;
  progress?: number;
  completionStatus?: "not_started" | "in_progress" | "completed";
}) => {
  const { data } = await apiClient.put(`/admin/career-assistance/registrations/${id}/guidance`, payload);
  return data.data;
};

export const addCareerAssistanceResource = async ({
  id,
  ...payload
}: {
  id: string;
  title: string;
  url?: string;
  category?: string;
  notes?: string;
}) => {
  const { data } = await apiClient.post(`/admin/career-assistance/registrations/${id}/resources`, payload);
  return data.data;
};

export const addCareerAssistanceSession = async ({
  id,
  ...payload
}: {
  id: string;
  sessionDate: string;
  mode: "video_call" | "phone_call" | "whatsapp" | "email_review";
  summary: string;
  outcome: string;
  nextFollowUpDate?: string | null;
}) => {
  const { data } = await apiClient.post(`/admin/career-assistance/registrations/${id}/sessions`, payload);
  return data.data;
};

export const getCareerAssistancePayments = async (
  params: { status?: string; duplicatesOnly?: string; page?: number; limit?: number } = {}
) => {
  const { data } = await apiClient.get("/admin/career-assistance/payments", { params });
  return data.data;
};

export const initiateCareerAssistanceRefund = async ({
  paymentId,
  reason,
  processViaRazorpay = true,
  markOnlyIfManual = false,
}: {
  paymentId: string;
  reason: string;
  processViaRazorpay?: boolean;
  markOnlyIfManual?: boolean;
}) => {
  const { data } = await apiClient.post(`/admin/career-assistance/payments/${paymentId}/refund`, {
    reason,
    processViaRazorpay,
    markOnlyIfManual,
  });
  return data.data;
};

export const getCareerAssistanceReports = async () => {
  const { data } = await apiClient.get("/admin/career-assistance/reports");
  return data.data;
};

export const deleteCareerAssistanceRegistration = async ({
  id,
  anonymize = false,
}: {
  id: string;
  anonymize?: boolean;
}) => {
  const { data } = await apiClient.delete(
    `/admin/career-assistance/registrations/${id}${anonymize ? "?anonymize=true" : ""}`
  );
  return data.data;
};

export const getCareerAssistanceAdminFormConfig = async (): Promise<{
  steps: CareerAssistanceFormStepConfig[];
  updatedAt?: string;
}> => {
  const { data } = await apiClient.get("/admin/career-assistance/form-config");
  return data.data;
};

export const updateCareerAssistanceAdminFormConfig = async (
  steps: CareerAssistanceFormStepConfig[]
): Promise<{ steps: CareerAssistanceFormStepConfig[]; updatedAt?: string }> => {
  const { data } = await apiClient.put("/admin/career-assistance/form-config", { steps });
  return data.data;
};

export const resetCareerAssistanceAdminFormConfig = async (): Promise<{
  steps: CareerAssistanceFormStepConfig[];
  updatedAt?: string;
}> => {
  const { data } = await apiClient.post("/admin/career-assistance/form-config/reset");
  return data.data;
};
