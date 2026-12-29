import { apiClient, getApiBaseUrl } from "./api-client";

export const studentApi = {
  // Dashboard & Profile
  getDashboard: async () => (await apiClient.get("/student/dashboard")).data.data,
  getProfile: async () => (await apiClient.get("/student/profile")).data.data,
  updateProfile: async (payload: Record<string, any>) =>
    (await apiClient.put("/student/profile", payload)).data.data,

  // Tasks & Submissions
  getTasks: async (status = "all") =>
    (await apiClient.get("/student/tasks", { params: { status } })).data.data,
  getTaskDetail: async (assignmentId: string) =>
    (await apiClient.get(`/student/tasks/${assignmentId}`)).data.data,
  markTaskInProgress: async (assignmentId: string) =>
    (await apiClient.patch(`/student/tasks/${assignmentId}/status`, { status: "In Progress" })).data
      .data,
  submitAssignment: async (assignmentId: string, formData: FormData) =>
    (
      await apiClient.post(`/student/tasks/${assignmentId}/submit`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data.data,
  getTaskFileDownloadUrl: (fileId: string, assignmentId: string, type: "reference" | "submission") =>
    `${getApiBaseUrl()}/student/tasks/files/${fileId}/download?assignmentId=${encodeURIComponent(
      assignmentId
    )}&type=${type}`,

  // Attendance
  getAttendance: async (month?: string) =>
    (await apiClient.get("/student/attendance", { params: month ? { month } : {} })).data.data,
  submitCorrectionRequest: async (payload: {
    attendanceRecordId?: string;
    date: string;
    requestedStatus: "Present" | "Late" | "Excused";
    reason: string;
  }) => (await apiClient.post("/student/attendance/correction-request", payload)).data.data,
  checkInWithCode: async (payload: { sessionId: string; code: string }) =>
    (await apiClient.post("/student/attendance/check-in", payload)).data.data,

  // Meetings
  getMeetings: async () => (await apiClient.get("/student/meetings")).data.data,

  // Learning Resources
  getResources: async () => (await apiClient.get("/student/resources")).data.data,
  toggleResourceComplete: async (resourceId: string) =>
    (await apiClient.post(`/student/resources/${resourceId}/toggle-complete`)).data.data,
  getResourceDownloadUrl: (resourceId: string) =>
    `${getApiBaseUrl()}/student/resources/${resourceId}/download`,

  // Progress
  getProgress: async () => (await apiClient.get("/student/progress")).data.data,

  // Announcements & Notifications
  getAnnouncements: async () => (await apiClient.get("/student/announcements")).data.data,
  getNotifications: async () => (await apiClient.get("/student/notifications")).data.data,
  markNotificationRead: async (id: string) =>
    (await apiClient.patch(`/student/notifications/${id}/read`)).data,
  markAllNotificationsRead: async () =>
    (await apiClient.patch("/student/notifications/read-all")).data,

  // Support Tickets
  getTickets: async () => (await apiClient.get("/student/tickets")).data.data,
  createTicket: async (formData: FormData) =>
    (
      await apiClient.post("/student/tickets", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data.data,
  getTicketDetail: async (ticketId: string) =>
    (await apiClient.get(`/student/tickets/${ticketId}`)).data.data,
  replyTicket: async (ticketId: string, formData: FormData) =>
    (
      await apiClient.post(`/student/tickets/${ticketId}/reply`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data.data,
  getTicketAttachmentUrl: (ticketId: string, fileId: string) =>
    `${getApiBaseUrl()}/student/tickets/${ticketId}/attachments/${fileId}/download`,

  // Calendar
  getCalendar: async () => (await apiClient.get("/student/calendar")).data.data,

  // Certificates
  getCertificates: async () => (await apiClient.get("/student/certificates")).data.data,

  // Fees & Payments (Phase-based Razorpay Checkout)
  getFees: async () => (await apiClient.get("/student/fees")).data.data,
  createFeeOrder: async (phaseId: string) =>
    (await apiClient.post("/student/fees/create-order", { phaseId })).data.data,
  verifyFeePayment: async (payload: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => (await apiClient.post("/student/fees/verify-payment", payload)).data.data,
  recordFeePaymentFailure: async (payload: {
    razorpayOrderId: string;
    reason?: string;
    status: "failed" | "cancelled";
  }) => (await apiClient.post("/student/fees/payment-failed", payload)).data,
};

export const studentAdminApi = {
  getDashboard: async (prefix = "/admin/students") => (await apiClient.get(`${prefix}/dashboard`)).data.data,
  getMentors: async (prefix = "/admin/students") => (await apiClient.get(`${prefix}/mentors`)).data.data,
  getCourses: async (prefix = "/admin/students") => (await apiClient.get(`${prefix}/courses`)).data.data,
  createCourse: async (payload: any, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/courses`, payload)).data.data,
  getBatches: async (prefix = "/admin/students") => (await apiClient.get(`${prefix}/batches`)).data.data,
  createBatch: async (payload: any, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/batches`, payload)).data.data,

  listStudents: async (params: Record<string, any> = {}, prefix = "/admin/students") =>
    (await apiClient.get(prefix, { params })).data.data,
  createStudent: async (payload: any, prefix = "/admin/students") =>
    (await apiClient.post(prefix, payload)).data.data,
  bulkCreateStudents: async (payload: any, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/bulk`, payload)).data.data,
  getStudentDetail: async (id: string, prefix = "/admin/students") =>
    (await apiClient.get(`${prefix}/${id}`)).data.data,
  updateStudent: async (id: string, payload: any, prefix = "/admin/students") =>
    (await apiClient.put(`${prefix}/${id}`, payload)).data.data,
  updateStudentStatus: async (id: string, payload: { status: string; suspensionReason?: string }, prefix = "/admin/students") =>
    (await apiClient.patch(`${prefix}/${id}/status`, payload)).data.data,
  resendInvitation: async (id: string, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/${id}/resend-invitation`)).data,
  resetAccess: async (id: string, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/${id}/reset-access`)).data,
  evaluateProgress: async (id: string, payload: any, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/${id}/evaluate`, payload)).data.data,

  listTasks: async (params: Record<string, any> = {}, prefix = "/admin/students") =>
    (await apiClient.get(`${prefix}/tasks`, { params })).data.data,
  createTask: async (formData: FormData, prefix = "/admin/students") =>
    (
      await apiClient.post(`${prefix}/tasks`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data.data,
  archiveTask: async (id: string, prefix = "/admin/students") =>
    (await apiClient.patch(`${prefix}/tasks/${id}/archive`)).data.data,
  getAssignmentSubmissions: async (assignmentId: string, prefix = "/admin/students") =>
    (await apiClient.get(`${prefix}/tasks/assignments/${assignmentId}`)).data.data,
  evaluateAssignment: async (assignmentId: string, payload: any, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/tasks/assignments/${assignmentId}/evaluate`, payload)).data.data,
  getSubmissionFileDownloadUrl: (assignmentId: string, fileId: string, prefix = "/admin/students") =>
    `${getApiBaseUrl()}${prefix}/tasks/assignments/${assignmentId}/files/${fileId}/download`,

  listAttendance: async (params: Record<string, any> = {}, prefix = "/admin/students") =>
    (await apiClient.get(`${prefix}/attendance`, { params })).data.data,
  markAttendance: async (payload: any, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/attendance/mark`, payload)).data.data,
  listCorrectionRequests: async (prefix = "/admin/students") =>
    (await apiClient.get(`${prefix}/attendance/correction-requests`)).data.data,
  reviewCorrectionRequest: async (id: string, payload: { status: "approved" | "rejected"; reviewNote?: string }, prefix = "/admin/students") =>
    (await apiClient.patch(`${prefix}/attendance/correction-requests/${id}`, payload)).data.data,

  listMeetings: async (prefix = "/admin/students") => (await apiClient.get(`${prefix}/meetings`)).data.data,
  createMeeting: async (payload: any, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/meetings`, payload)).data.data,
  updateMeeting: async (id: string, payload: any, prefix = "/admin/students") =>
    (await apiClient.put(`${prefix}/meetings/${id}`, payload)).data.data,

  listResources: async (prefix = "/admin/students") => (await apiClient.get(`${prefix}/resources`)).data.data,
  createResource: async (formData: FormData, prefix = "/admin/students") =>
    (
      await apiClient.post(`${prefix}/resources`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data.data,
  deleteResource: async (id: string, prefix = "/admin/students") =>
    (await apiClient.delete(`${prefix}/resources/${id}`)).data,

  listAnnouncements: async (prefix = "/admin/students") => (await apiClient.get(`${prefix}/announcements`)).data.data,
  publishAnnouncement: async (payload: any, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/announcements`, payload)).data.data,

  listTickets: async (prefix = "/admin/students") => (await apiClient.get(`${prefix}/tickets`)).data.data,
  getTicketDetail: async (ticketId: string, prefix = "/admin/students") =>
    (await apiClient.get(`${prefix}/tickets/${ticketId}`)).data.data,
  replyTicket: async (ticketId: string, payload: { message: string; status?: string }, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/tickets/${ticketId}/reply`, payload)).data.data,

  getSettings: async () => (await apiClient.get("/admin/students/settings")).data.data,
  updateSettings: async (payload: any) => (await apiClient.put("/admin/students/settings", payload)).data.data,
  getAuditLogs: async () => (await apiClient.get("/admin/students/audit-logs")).data.data,

  // Student Fee Management & Audit Logs (Admin)
  listFeePayments: async (prefix = "/admin/students") =>
    (await apiClient.get(`${prefix}/fee-payments`)).data.data,
  reconcileFeePayment: async (paymentId: string, prefix = "/admin/students") =>
    (await apiClient.post(`${prefix}/fee-payments/${paymentId}/reconcile`)).data,
  getStudentFees: async (id: string, prefix = "/admin/students") =>
    (await apiClient.get(`${prefix}/${id}/fees`)).data.data,
  updateStudentFees: async (
    id: string,
    payload: {
      phases: Array<{
        _id?: string;
        title: string;
        description?: string;
        amountInr: number;
        dueDate?: string | null;
        status?: "pending" | "waived";
      }>;
      notes?: string;
      reason?: string;
    },
    prefix = "/admin/students"
  ) => (await apiClient.put(`${prefix}/${id}/fees`, payload)).data.data,
  recordManualFeePayment: async (
    id: string,
    payload: {
      phaseId: string;
      amountInr: number;
      method: string;
      referenceNumber?: string;
      notes?: string;
    },
    prefix = "/admin/students"
  ) => (await apiClient.post(`${prefix}/${id}/fees/manual-payment`, payload)).data.data,
  getStudentFeeAuditLogs: async (id: string, prefix = "/admin/students") =>
    (await apiClient.get(`${prefix}/${id}/fees/audit-logs`)).data.data,
};
