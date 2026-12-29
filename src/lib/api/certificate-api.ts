import { apiClient, getApiBaseUrl } from "./api-client";

export interface CertificateCategoryDTO {
  _id: string;
  name: string;
  slug: string;
  code: string;
  description: string;
  issuanceBasis: string;
  requiresEligibilityVerification: boolean;
  allowsInstantIssuance: boolean;
  icon: string;
  displayOrder: number;
  isActive: boolean;
}

export interface CertificateDurationDTO {
  label: string;
  days: number;
  priceInr: number;
  pricePaise: number;
  isActive: boolean;
}

export interface CertificateServiceDTO {
  _id: string;
  categoryId: CertificateCategoryDTO | string;
  title: string;
  slug: string;
  code: string;
  courseName: string;
  description: string;
  durations: CertificateDurationDTO[];
  basePricePaise: number;
  formatPricing: {
    digitalPaise: number;
    hardCopyPaise: number;
  };
  requiredFields: Array<{
    key: string;
    label: string;
    type: "text" | "textarea" | "date" | "select" | "number" | "url";
    required: boolean;
    placeholder?: string;
    options?: string[];
    helpText?: string;
  }>;
  requiredDocuments: Array<{
    key: string;
    label: string;
    required: boolean;
    maxSizeMb: number;
    allowedExtensions: string[];
    helpText?: string;
  }>;
  eligibilityRequirements: string;
  validityPolicy?: {
    hasExpiry: boolean;
    validityMonths: number | null;
    renewalAllowed: boolean;
    policySummary: string;
  };
  numberingPrefix: string;
  instantIssuance: boolean;
  requiresDates: boolean;
  requiresAchievementDetails: boolean;
  isActive: boolean;
}

export const certificateApi = {
  // Public
  async getCatalog() {
    const res = await apiClient.get("/public/certificates/catalog");
    return res.data?.data;
  },

  async submitApplication(formData: FormData) {
    const res = await apiClient.post("/public/certificates/apply", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data?.data;
  },

  async createOrder(applicationId: string) {
    const res = await apiClient.post("/public/certificates/create-order", { applicationId });
    return res.data?.data;
  },

  async verifyPayment(payload: {
    applicationId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) {
    const res = await apiClient.post("/public/certificates/verify-payment", payload);
    return res.data?.data;
  },

  async recordPaymentFailure(payload: {
    applicationId: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    reason?: string;
    status: "failed" | "cancelled";
  }) {
    const res = await apiClient.post("/public/certificates/payment-failed", payload);
    return res.data?.data;
  },

  async verifyPublicCertificate(certificateNumber: string) {
    const res = await apiClient.get(
      `/public/certificates/verify/${encodeURIComponent(certificateNumber)}`
    );
    return res.data?.data;
  },

  async guestLookup(applicationReference: string, guestAccessToken: string) {
    const res = await apiClient.post("/public/certificates/guest-lookup", {
      applicationReference,
      guestAccessToken,
    });
    return res.data?.data;
  },

  getGuestDownloadUrl(applicationId: string, guestAccessToken: string) {
    return `${getApiBaseUrl()}/public/certificates/download/${encodeURIComponent(
      applicationId
    )}?token=${encodeURIComponent(guestAccessToken)}`;
  },

  async submitGuestCorrectionRequest(payload: {
    certificateId: string;
    guestAccessToken?: string;
    requestedFields: {
      recipientName?: string;
      courseName?: string;
      durationLabel?: string;
      achievementDetails?: string;
    };
    reason: string;
  }) {
    const res = await apiClient.post("/public/certificates/correction-request", payload);
    return res.data?.data;
  },

  // Authenticated Applicant / Student
  async getMyDashboard() {
    const res = await apiClient.get("/certificates/my");
    return res.data?.data;
  },

  getMyDownloadUrl(certificateId: string) {
    return `${getApiBaseUrl()}/certificates/my/${encodeURIComponent(certificateId)}/download`;
  },

  async submitMyCorrectionRequest(payload: {
    certificateId: string;
    requestedFields: {
      recipientName?: string;
      courseName?: string;
      durationLabel?: string;
      achievementDetails?: string;
    };
    reason: string;
  }) {
    const res = await apiClient.post("/certificates/my/correction-request", payload);
    return res.data?.data;
  },

  // Admin
  async getAdminDashboard() {
    const res = await apiClient.get("/admin/certificates/dashboard");
    return res.data?.data;
  },

  async getAdminFinancialReports() {
    const res = await apiClient.get("/admin/certificates/reports/financial");
    return res.data?.data;
  },

  getAdminExportUrl() {
    return `${getApiBaseUrl()}/admin/certificates/reports/export`;
  },

  async listAdminCategories() {
    const res = await apiClient.get("/admin/certificates/categories");
    return res.data?.data?.categories || [];
  },

  async createAdminCategory(payload: Record<string, any>) {
    const res = await apiClient.post("/admin/certificates/categories", payload);
    return res.data?.data?.category;
  },

  async updateAdminCategory(id: string, payload: Record<string, any>) {
    const res = await apiClient.patch(`/admin/certificates/categories/${id}`, payload);
    return res.data?.data?.category;
  },

  async listAdminServices() {
    const res = await apiClient.get("/admin/certificates/services");
    return res.data?.data?.services || [];
  },

  async createAdminService(payload: Record<string, any>) {
    const res = await apiClient.post("/admin/certificates/services", payload);
    return res.data?.data?.service;
  },

  async updateAdminService(id: string, payload: Record<string, any>) {
    const res = await apiClient.patch(`/admin/certificates/services/${id}`, payload);
    return res.data?.data?.service;
  },

  async listAdminTemplates() {
    const res = await apiClient.get("/admin/certificates/templates");
    return res.data?.data?.templates || [];
  },

  async createAdminTemplate(payload: Record<string, any>) {
    const res = await apiClient.post("/admin/certificates/templates", payload);
    return res.data?.data?.template;
  },

  async updateAdminTemplate(id: string, payload: Record<string, any>) {
    const res = await apiClient.patch(`/admin/certificates/templates/${id}`, payload);
    return res.data?.data?.template;
  },

  async listAdminTerms() {
    const res = await apiClient.get("/admin/certificates/terms");
    return res.data?.data?.terms || [];
  },

  async createAdminTerms(payload: Record<string, any>) {
    const res = await apiClient.post("/admin/certificates/terms", payload);
    return res.data?.data?.term;
  },

  async listAdminApplications(params?: Record<string, string>) {
    const res = await apiClient.get("/admin/certificates/applications", { params });
    return res.data?.data;
  },

  async getAdminApplicationDetail(id: string) {
    const res = await apiClient.get(`/admin/certificates/applications/${id}`);
    return res.data?.data;
  },

  async adminIssueOrRegenerate(applicationId: string, forceRegenerate = false) {
    const res = await apiClient.post(`/admin/certificates/applications/${applicationId}/issue`, {
      forceRegenerate,
    });
    return res.data?.data?.certificate;
  },

  async adminRevokeCertificate(certificateId: string, reason: string) {
    const res = await apiClient.post(`/admin/certificates/issued/${certificateId}/revoke`, {
      reason,
    });
    return res.data?.data?.certificate;
  },

  getAdminCertificateDownloadUrl(certificateId: string) {
    return `${getApiBaseUrl()}/admin/certificates/issued/${encodeURIComponent(
      certificateId
    )}/download`;
  },

  async listAdminPayments(params?: Record<string, string>) {
    const res = await apiClient.get("/admin/certificates/payments", { params });
    return res.data?.data;
  },

  async initiateAdminRefund(paymentId: string, reason: string, amountPaise?: number) {
    const res = await apiClient.post(`/admin/certificates/payments/${paymentId}/refund`, {
      reason,
      amountPaise,
    });
    return res.data?.data?.payment;
  },

  async reconcileAdminPayment(paymentId: string) {
    const res = await apiClient.post(`/admin/certificates/payments/${paymentId}/reconcile`);
    return res.data?.data;
  },

  async downloadAuthenticatedFile(relativeApiPath: string, fallbackFilename: string) {
    const res = await apiClient.get(relativeApiPath, { responseType: "blob" });
    const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = blobUrl;
    link.setAttribute("download", fallbackFilename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },

  async listAdminCorrectionRequests() {
    const res = await apiClient.get("/admin/certificates/correction-requests");
    return res.data?.data?.requests || [];
  },

  async reviewAdminCorrectionRequest(
    id: string,
    status: "approved" | "rejected",
    reviewNotes?: string
  ) {
    const res = await apiClient.patch(`/admin/certificates/correction-requests/${id}`, {
      status,
      reviewNotes,
    });
    return res.data?.data?.request;
  },

  async listAdminAuditLogs() {
    const res = await apiClient.get("/admin/certificates/audit-logs");
    return res.data?.data;
  },
};
