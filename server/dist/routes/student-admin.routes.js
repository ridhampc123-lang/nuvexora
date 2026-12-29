"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const student_storage_helper_js_1 = require("../helpers/student-storage.helper.js");
const student_admin_controller_js_1 = require("../controllers/student-admin.controller.js");
const student_fee_controller_js_1 = require("../controllers/student-fee.controller.js");
const router = (0, express_1.Router)();
router.use(auth_middleware_js_1.verifyJWT);
router.use((0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN", "MENTOR", "MANAGER", "DEVELOPER", "DESIGNER", "QA_ENGINEER", "EMPLOYEE"));
const requireAdminOrMentor = (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.view"]);
// Dashboard & Mentors
router.get("/dashboard", requireAdminOrMentor, student_admin_controller_js_1.getAdminStudentDashboard);
router.get("/mentors", requireAdminOrMentor, student_admin_controller_js_1.listAvailableMentors);
// Courses & Batches
router.get("/courses", requireAdminOrMentor, student_admin_controller_js_1.listCourses);
router.post("/courses", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN"), student_admin_controller_js_1.createCourse);
router.put("/courses/:id", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN"), student_admin_controller_js_1.updateCourse);
router.get("/batches", requireAdminOrMentor, student_admin_controller_js_1.listBatches);
router.post("/batches", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN"), student_admin_controller_js_1.createBatch);
router.put("/batches/:id", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN"), student_admin_controller_js_1.updateBatch);
// Tasks
router.get("/tasks", requireAdminOrMentor, student_admin_controller_js_1.listAdminTasks);
router.post("/tasks", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.tasks.manage"]), student_storage_helper_js_1.studentUploadMiddleware.array("referenceDocuments", 5), student_admin_controller_js_1.createAdminTask);
router.patch("/tasks/:id/archive", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.tasks.manage"]), student_admin_controller_js_1.archiveAdminTask);
router.get("/tasks/assignments/:assignmentId", requireAdminOrMentor, student_admin_controller_js_1.getTaskAssignmentSubmissions);
router.post("/tasks/assignments/:assignmentId/evaluate", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.tasks.manage"]), student_admin_controller_js_1.evaluateTaskAssignment);
router.get("/tasks/assignments/:assignmentId/files/:fileId/download", requireAdminOrMentor, student_admin_controller_js_1.downloadAdminTaskFile);
// Attendance
router.get("/attendance", requireAdminOrMentor, student_admin_controller_js_1.listAttendanceRecords);
router.post("/attendance/mark", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.attendance.manage"]), student_admin_controller_js_1.markBatchAttendance);
router.get("/attendance/correction-requests", requireAdminOrMentor, student_admin_controller_js_1.listAttendanceCorrectionRequests);
router.patch("/attendance/correction-requests/:id", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.attendance.manage"]), student_admin_controller_js_1.reviewAttendanceCorrectionRequest);
// Meetings
router.get("/meetings", requireAdminOrMentor, student_admin_controller_js_1.listAdminMeetings);
router.post("/meetings", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.meetings.manage"]), student_admin_controller_js_1.createAdminMeeting);
router.put("/meetings/:id", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.meetings.manage"]), student_admin_controller_js_1.updateAdminMeeting);
// Learning Resources
router.get("/resources", requireAdminOrMentor, student_admin_controller_js_1.listAdminResources);
router.post("/resources", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.resources.manage"]), student_storage_helper_js_1.studentUploadMiddleware.single("file"), student_admin_controller_js_1.createAdminResource);
router.delete("/resources/:id", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.resources.manage"]), student_admin_controller_js_1.deleteAdminResource);
// Announcements
router.get("/announcements", requireAdminOrMentor, student_admin_controller_js_1.listAnnouncements);
router.post("/announcements", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.announcements.manage"]), student_admin_controller_js_1.publishAnnouncement);
// Support Tickets
router.get("/tickets", requireAdminOrMentor, student_admin_controller_js_1.listAdminSupportTickets);
router.get("/tickets/:ticketId", requireAdminOrMentor, student_admin_controller_js_1.getAdminTicketDetail);
router.post("/tickets/:ticketId/reply", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.support.manage"]), student_admin_controller_js_1.replyAdminSupportTicket);
// Super Admin Controls
router.get("/settings", auth_middleware_js_1.requireSuperAdmin, student_admin_controller_js_1.getStudentPortalSettings);
router.put("/settings", auth_middleware_js_1.requireSuperAdmin, student_admin_controller_js_1.updateStudentPortalSettings);
router.get("/audit-logs", auth_middleware_js_1.requireSuperAdmin, student_admin_controller_js_1.getStudentAuditLogs);
// Student Fee Management (Admin)
router.get("/fee-payments", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN"), student_fee_controller_js_1.listAdminStudentFeePayments);
router.post("/fee-payments/:paymentId/reconcile", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN"), student_fee_controller_js_1.reconcileAdminStudentFeePayment);
// Students Directory & Individual Management
router.get("/", requireAdminOrMentor, student_admin_controller_js_1.listStudents);
router.post("/", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN"], ["students.create"]), student_admin_controller_js_1.createStudent);
router.post("/bulk", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN"], ["students.create"]), student_admin_controller_js_1.bulkCreateStudents);
router.get("/:id", requireAdminOrMentor, student_admin_controller_js_1.getStudentDetailById);
router.put("/:id", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN"], ["students.edit"]), student_admin_controller_js_1.updateStudent);
router.patch("/:id/status", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN"], ["students.edit"]), student_admin_controller_js_1.updateStudentStatus);
router.post("/:id/resend-invitation", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN"], ["students.edit"]), student_admin_controller_js_1.resendStudentInvitation);
router.post("/:id/reset-access", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN"], ["students.edit"]), student_admin_controller_js_1.resetStudentAccess);
router.post("/:id/evaluate", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.tasks.manage"]), student_admin_controller_js_1.evaluateStudentProgress);
// Individual Student Fee & Audit Endpoints
router.get("/:id/fees", requireAdminOrMentor, student_fee_controller_js_1.getAdminStudentFeeDetails);
router.put("/:id/fees", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN"), student_fee_controller_js_1.updateAdminStudentFeePlan);
router.post("/:id/fees/manual-payment", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN"), student_fee_controller_js_1.recordAdminStudentManualPayment);
router.get("/:id/fees/audit-logs", requireAdminOrMentor, student_fee_controller_js_1.getAdminStudentFeeAuditLogs);
exports.default = router;
