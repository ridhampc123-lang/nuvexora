import { apiClient } from "./api-client";

export interface InternshipDurationOption {
  label: string;
  days: number;
  priceInr: number;
  isActive: boolean;
}

export interface InternshipTimeSlot {
  label: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface InternshipOfferPublicConfig {
  courses: string[];
  durations: InternshipDurationOption[];
  timeSlots: InternshipTimeSlot[];
  allowOnline: boolean;
  allowOffline: boolean;
  showModeOnLetter?: boolean;
  officeAddress: string;
  organizationName: string;
  isAcceptingApplications: boolean;
  signatoryName?: string;
  signatoryTitle?: string;
}

export interface InternshipOfferRecord {
  _id: string;
  offerNumber: string;
  studentName: string;
  email: string;
  phone: string;
  collegeName?: string;
  semester?: string;
  fieldOfStudy?: string;
  courseName: string;
  durationLabel: string;
  durationDays: number;
  mode: "online" | "offline";
  showModeOnLetter?: boolean;
  timeSlot: string;
  startDate: string;
  endDate: string;
  amountInr: number;
  paymentStatus: "pending" | "paid" | "free";
  status: "pending" | "issued" | "completed" | "cancelled";
  downloadToken?: string;
  notes?: string;
  certificateId?: string | null;
  issuedAt: string;
  createdAt: string;
}

function getApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL || "/api/v1").replace(/\/$/, "");
}

export const internshipOfferApi = {
  getPublicConfig: async (): Promise<InternshipOfferPublicConfig> => {
    const res = await apiClient.get("/internship-offers/config");
    return res.data.data;
  },

  applyPublic: async (payload: {
    studentName: string;
    email: string;
    phone: string;
    collegeName: string;
    semester: string;
    fieldOfStudy: string;
    courseName: string;
    durationDays: number;
    mode: "online" | "offline";
    showModeOnLetter?: boolean;
    timeSlot: string;
    startDate: string;
  }): Promise<{ offer: InternshipOfferRecord; razorpayConfigured: boolean; razorpayKeyId?: string | null }> => {
    const res = await apiClient.post("/internship-offers/apply", payload);
    return {
      offer: res.data.data,
      razorpayConfigured: Boolean(res.data.razorpayConfigured),
      razorpayKeyId: res.data.razorpayKeyId || null,
    };
  },

  createRazorpayOrder: async (offerNumber: string, token: string) => {
    const res = await apiClient.post(
      `/internship-offers/${encodeURIComponent(offerNumber)}/razorpay/order`,
      { token }
    );
    return res.data.data as { orderId: string; amount: number; currency: string; keyId: string };
  },

  verifyRazorpayPayment: async (
    offerNumber: string,
    payload: {
      token: string;
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }
  ): Promise<InternshipOfferRecord> => {
    const res = await apiClient.post(
      `/internship-offers/${encodeURIComponent(offerNumber)}/razorpay/verify`,
      payload
    );
    return res.data.data;
  },

  getPublicPdfUrl: (offerNumber: string, token?: string) =>
    `${getApiBase()}/internship-offers/${encodeURIComponent(offerNumber)}/pdf${
      token ? `?token=${encodeURIComponent(token)}` : ""
    }`,

  // Admin endpoints
  getAdminConfig: async (): Promise<InternshipOfferPublicConfig> => {
    const res = await apiClient.get("/admin/internship-offers/config");
    return res.data.data;
  },

  updateAdminConfig: async (payload: Partial<InternshipOfferPublicConfig>) => {
    const res = await apiClient.put("/admin/internship-offers/config", payload);
    return res.data.data;
  },

  listAdminOffers: async (params?: { search?: string; status?: string }): Promise<InternshipOfferRecord[]> => {
    const res = await apiClient.get("/admin/internship-offers", { params });
    return res.data.data || [];
  },

  createAdminOffer: async (payload: {
    studentName: string;
    email: string;
    phone: string;
    collegeName: string;
    semester: string;
    fieldOfStudy: string;
    courseName: string;
    durationLabel: string;
    durationDays: number;
    mode: "online" | "offline";
    showModeOnLetter?: boolean;
    timeSlot: string;
    startDate: string;
    endDate?: string;
    amountInr: number;
    paymentStatus: "pending" | "paid" | "free";
    notes?: string;
  }): Promise<InternshipOfferRecord> => {
    const res = await apiClient.post("/admin/internship-offers", payload);
    return res.data.data;
  },

  updateAdminOffer: async (id: string, payload: Partial<InternshipOfferRecord>) => {
    const res = await apiClient.patch(`/admin/internship-offers/${id}`, payload);
    return res.data.data;
  },

  deleteAdminOffer: async (id: string) => {
    const res = await apiClient.delete(`/admin/internship-offers/${id}`);
    return res.data;
  },

  downloadAdminOfferPdf: async (id: string, offerNumber: string) => {
    const res = await apiClient.get(`/admin/internship-offers/${id}/pdf`, {
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${offerNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  directIssueCertificate: async (payload: {
    recipientName: string;
    recipientEmail: string;
    phone?: string;
    courseName: string;
    durationLabel: string;
    relevantStartDate?: string;
    relevantEndDate?: string;
    issueDate?: string;
    achievementDetails?: string;
    signatoryName?: string;
    signatoryTitle?: string;
    internshipOfferId?: string;
  }) => {
    const res = await apiClient.post("/admin/certificates/direct-issue", payload);
    return res.data.data;
  },

  listIssuedCertificates: async (search?: string) => {
    const res = await apiClient.get("/admin/certificates/issued", {
      params: search ? { search } : undefined,
    });
    return res.data.data || [];
  },
};
