import { apiClient } from "./api-client";
import type {
  ApplicationStatus,
  FormBuilderResponse,
  FormFieldConfig,
  JobPositionItem,
  JobStatus,
  PublicJobApplicationPayload,
} from "@/types/recruitment";

// ============================================================================
// ADMIN RECRUITMENT API
// ============================================================================

export const getRecruitmentErrorMessage = (err: unknown, fallback: string): string => {
  if (err && typeof err === "object") {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    if (maybeAxios.response?.data?.message) return maybeAxios.response.data.message;
    if (maybeAxios.message) return maybeAxios.message;
  }
  return fallback;
};

export const getRecruitmentJobs = async (): Promise<JobPositionItem[]> => {
  const { data } = await apiClient.get("/admin/recruitment/jobs");
  return Array.isArray(data.data) ? data.data : [];
};

export const createRecruitmentJob = async (
  payload: Record<string, unknown>
): Promise<JobPositionItem> => {
  const { data } = await apiClient.post("/admin/recruitment/jobs", payload);
  return data.data;
};

export const getRecruitmentJobById = async (jobId: string) => {
  const { data } = await apiClient.get(`/admin/recruitment/jobs/${jobId}`);
  return data.data;
};

export const updateRecruitmentJob = async ({
  jobId,
  ...payload
}: {
  jobId: string;
  [key: string]: unknown;
}): Promise<JobPositionItem> => {
  const { data } = await apiClient.patch(`/admin/recruitment/jobs/${jobId}`, payload);
  return data.data;
};

export const updateRecruitmentJobLink = async ({
  jobId,
  ...payload
}: {
  jobId: string;
  linkActive?: boolean;
  status?: JobStatus;
  applicationDeadline?: string | null;
  linkExpiresAt?: string | null;
  showDescriptionOnPublicForm?: boolean;
  regenerateToken?: boolean;
}): Promise<JobPositionItem> => {
  const { data } = await apiClient.patch(`/admin/recruitment/jobs/${jobId}/link`, payload);
  return data.data;
};

export const deleteRecruitmentJob = async ({
  jobId,
  confirm = false,
}: {
  jobId: string;
  confirm?: boolean;
}) => {
  const { data } = await apiClient.delete(
    `/admin/recruitment/jobs/${jobId}${confirm ? "?confirm=true" : ""}`
  );
  return data.data;
};

// Form Builder
export const getJobFormBuilder = async (jobId: string): Promise<FormBuilderResponse> => {
  const { data } = await apiClient.get(`/admin/recruitment/jobs/${jobId}/form`);
  return data.data;
};

export const saveJobFormDraft = async ({
  jobId,
  fields,
}: {
  jobId: string;
  fields: FormFieldConfig[];
}) => {
  const { data } = await apiClient.put(`/admin/recruitment/jobs/${jobId}/form`, { fields });
  return data.data;
};

export const publishJobForm = async ({
  jobId,
  fields,
  activateJob = true,
}: {
  jobId: string;
  fields: FormFieldConfig[];
  activateJob?: boolean;
}) => {
  const { data } = await apiClient.post(`/admin/recruitment/jobs/${jobId}/form/publish`, {
    fields,
    activateJob,
  });
  return data.data;
};

// Position-wise Candidate Applications
export const getJobApplications = async (
  jobId: string,
  params: {
    search?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
  } = {}
) => {
  const { data } = await apiClient.get(`/admin/recruitment/jobs/${jobId}/applications`, {
    params,
  });
  return data.data;
};

export const getApplicationDetails = async (applicationId: string) => {
  const { data } = await apiClient.get(`/admin/recruitment/applications/${applicationId}`);
  return data.data;
};

export const updateApplicationStatus = async ({
  applicationId,
  status,
  reason,
}: {
  applicationId: string;
  status: ApplicationStatus;
  reason?: string;
}) => {
  const { data } = await apiClient.patch(
    `/admin/recruitment/applications/${applicationId}/status`,
    { status, reason }
  );
  return data.data;
};

export const addApplicationNote = async ({
  applicationId,
  note,
}: {
  applicationId: string;
  note: string;
}) => {
  const { data } = await apiClient.post(`/admin/recruitment/applications/${applicationId}/notes`, {
    note,
  });
  return data.data;
};

export const deleteApplicationNote = async ({
  applicationId,
  noteId,
}: {
  applicationId: string;
  noteId: string;
}) => {
  const { data } = await apiClient.delete(
    `/admin/recruitment/applications/${applicationId}/notes/${noteId}`
  );
  return data.data;
};

export const deleteCandidateApplication = async (applicationId: string) => {
  const { data } = await apiClient.delete(`/admin/recruitment/applications/${applicationId}`);
  return data.data;
};

export const fetchCandidateAttachmentBlob = async (
  applicationId: string,
  fileId: string,
  fallbackMimeType = "application/pdf"
): Promise<{ blob: Blob; mimeType: string }> => {
  const response = await apiClient.get(
    `/admin/recruitment/applications/${applicationId}/files/${fileId}?inline=true`,
    { responseType: "blob" }
  );
  const contentType =
    (response.headers?.["content-type"] as string | undefined) ||
    response.data?.type ||
    fallbackMimeType;
  const blob = new Blob([response.data], { type: contentType });
  return { blob, mimeType: contentType };
};

export const downloadCandidateAttachment = async (
  applicationId: string,
  fileId: string,
  filename: string
) => {
  const response = await apiClient.get(
    `/admin/recruitment/applications/${applicationId}/files/${fileId}`,
    { responseType: "blob" }
  );
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename || "document");
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

// ============================================================================
// PUBLIC CANDIDATE API
// ============================================================================

export const getPublicOpenPositions = async () => {
  try {
    const { data } = await apiClient.get("/public/careers");
    return Array.isArray(data.data) ? data.data : [];
  } catch {
    return [];
  }
};

export const getPublicApplicationByToken = async (
  token: string
): Promise<PublicJobApplicationPayload> => {
  const { data } = await apiClient.get(`/public/apply/${encodeURIComponent(token)}`);
  return data.data;
};

export const submitPublicApplication = async (
  token: string,
  answers: Record<string, unknown>,
  filesByFieldId: Record<string, File>
) => {
  const formData = new FormData();
  formData.append("answers", JSON.stringify(answers));
  for (const [fieldId, file] of Object.entries(filesByFieldId)) {
    if (file) {
      formData.append(`file_${fieldId}`, file);
    }
  }

  const { data } = await apiClient.post(
    `/public/apply/${encodeURIComponent(token)}`,
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }
  );
  return data.data;
};
