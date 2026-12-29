"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const student_storage_helper_js_1 = require("../helpers/student-storage.helper.js");
const student_portal_controller_js_1 = require("../controllers/student-portal.controller.js");
const student_fee_controller_js_1 = require("../controllers/student-fee.controller.js");
const router = (0, express_1.Router)();
router.use(auth_middleware_js_1.verifyJWT);
router.use((0, auth_middleware_js_1.requireRole)("STUDENT"));
// Dashboard & Profile
router.get("/dashboard", student_portal_controller_js_1.getStudentDashboard);
router.get("/profile", student_portal_controller_js_1.getStudentProfile);
router.put("/profile", student_portal_controller_js_1.updateStudentProfile);
// Tasks & Submissions
router.get("/tasks", student_portal_controller_js_1.getStudentTasks);
router.get("/tasks/:assignmentId", student_portal_controller_js_1.getStudentTaskDetail);
router.patch("/tasks/:assignmentId/status", student_portal_controller_js_1.updateStudentTaskStatus);
router.post("/tasks/:assignmentId/submit", student_storage_helper_js_1.studentUploadMiddleware.array("files", 10), student_portal_controller_js_1.submitStudentAssignment);
router.get("/tasks/files/:fileId/download", student_portal_controller_js_1.downloadStudentTaskFile);
// Attendance
router.get("/attendance", student_portal_controller_js_1.getStudentAttendance);
router.post("/attendance/correction-request", student_portal_controller_js_1.submitAttendanceCorrectionRequest);
router.post("/attendance/check-in", student_portal_controller_js_1.checkInWithSessionCode);
// Meetings
router.get("/meetings", student_portal_controller_js_1.getStudentMeetings);
// Learning Resources
router.get("/resources", student_portal_controller_js_1.getStudentLearningResources);
router.post("/resources/:resourceId/toggle-complete", student_portal_controller_js_1.toggleLearningResourceCompletion);
router.get("/resources/:resourceId/download", student_portal_controller_js_1.downloadLearningResource);
// Progress & Evaluation
router.get("/progress", student_portal_controller_js_1.getStudentProgress);
// Announcements & Notifications
router.get("/announcements", student_portal_controller_js_1.getStudentAnnouncements);
router.get("/notifications", student_portal_controller_js_1.getStudentNotifications);
router.patch("/notifications/:id/read", student_portal_controller_js_1.markStudentNotificationRead);
router.patch("/notifications/read-all", student_portal_controller_js_1.markAllStudentNotificationsRead);
// Support Tickets
router.get("/tickets", student_portal_controller_js_1.getStudentSupportTickets);
router.post("/tickets", student_storage_helper_js_1.studentUploadMiddleware.array("attachments", 5), student_portal_controller_js_1.createStudentSupportTicket);
router.get("/tickets/:ticketId", student_portal_controller_js_1.getStudentTicketDetail);
router.post("/tickets/:ticketId/reply", student_storage_helper_js_1.studentUploadMiddleware.array("attachments", 5), student_portal_controller_js_1.replyStudentSupportTicket);
router.get("/tickets/:ticketId/attachments/:fileId/download", student_portal_controller_js_1.downloadStudentTicketAttachment);
// Calendar
router.get("/calendar", student_portal_controller_js_1.getStudentCalendar);
// Certificates Integration
router.get("/certificates", student_portal_controller_js_1.getStudentCertificates);
// Fee Payments (Phase-based Razorpay Checkout)
router.get("/fees", student_fee_controller_js_1.getMyStudentFees);
router.post("/fees/create-order", student_fee_controller_js_1.createMyStudentFeeOrder);
router.post("/fees/verify-payment", student_fee_controller_js_1.verifyMyStudentFeePayment);
router.post("/fees/payment-failed", student_fee_controller_js_1.recordMyStudentFeePaymentFailure);
exports.default = router;
