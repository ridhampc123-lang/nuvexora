import { Router } from "express";
import { verifyJWT, requireRole } from "../middleware/auth.middleware.js";
import { studentUploadMiddleware } from "../helpers/student-storage.helper.js";
import {
  getStudentDashboard,
  getStudentProfile,
  updateStudentProfile,
  getStudentTasks,
  getStudentTaskDetail,
  updateStudentTaskStatus,
  submitStudentAssignment,
  downloadStudentTaskFile,
  getStudentAttendance,
  submitAttendanceCorrectionRequest,
  checkInWithSessionCode,
  getStudentMeetings,
  getStudentLearningResources,
  toggleLearningResourceCompletion,
  downloadLearningResource,
  getStudentProgress,
  getStudentAnnouncements,
  getStudentNotifications,
  markStudentNotificationRead,
  markAllStudentNotificationsRead,
  getStudentSupportTickets,
  createStudentSupportTicket,
  getStudentTicketDetail,
  replyStudentSupportTicket,
  downloadStudentTicketAttachment,
  getStudentCalendar,
  getStudentCertificates,
} from "../controllers/student-portal.controller.js";
import {
  getMyStudentFees,
  createMyStudentFeeOrder,
  verifyMyStudentFeePayment,
  recordMyStudentFeePaymentFailure,
} from "../controllers/student-fee.controller.js";

const router = Router();

router.use(verifyJWT);
router.use(requireRole("STUDENT"));

// Dashboard & Profile
router.get("/dashboard", getStudentDashboard);
router.get("/profile", getStudentProfile);
router.put("/profile", updateStudentProfile);

// Tasks & Submissions
router.get("/tasks", getStudentTasks);
router.get("/tasks/:assignmentId", getStudentTaskDetail);
router.patch("/tasks/:assignmentId/status", updateStudentTaskStatus);
router.post(
  "/tasks/:assignmentId/submit",
  studentUploadMiddleware.array("files", 10),
  submitStudentAssignment
);
router.get("/tasks/files/:fileId/download", downloadStudentTaskFile);

// Attendance
router.get("/attendance", getStudentAttendance);
router.post("/attendance/correction-request", submitAttendanceCorrectionRequest);
router.post("/attendance/check-in", checkInWithSessionCode);

// Meetings
router.get("/meetings", getStudentMeetings);

// Learning Resources
router.get("/resources", getStudentLearningResources);
router.post("/resources/:resourceId/toggle-complete", toggleLearningResourceCompletion);
router.get("/resources/:resourceId/download", downloadLearningResource);

// Progress & Evaluation
router.get("/progress", getStudentProgress);

// Announcements & Notifications
router.get("/announcements", getStudentAnnouncements);
router.get("/notifications", getStudentNotifications);
router.patch("/notifications/:id/read", markStudentNotificationRead);
router.patch("/notifications/read-all", markAllStudentNotificationsRead);

// Support Tickets
router.get("/tickets", getStudentSupportTickets);
router.post(
  "/tickets",
  studentUploadMiddleware.array("attachments", 5),
  createStudentSupportTicket
);
router.get("/tickets/:ticketId", getStudentTicketDetail);
router.post(
  "/tickets/:ticketId/reply",
  studentUploadMiddleware.array("attachments", 5),
  replyStudentSupportTicket
);
router.get("/tickets/:ticketId/attachments/:fileId/download", downloadStudentTicketAttachment);

// Calendar
router.get("/calendar", getStudentCalendar);

// Certificates Integration
router.get("/certificates", getStudentCertificates);

// Fee Payments (Phase-based Razorpay Checkout)
router.get("/fees", getMyStudentFees);
router.post("/fees/create-order", createMyStudentFeeOrder);
router.post("/fees/verify-payment", verifyMyStudentFeePayment);
router.post("/fees/payment-failed", recordMyStudentFeePaymentFailure);

export default router;
