import { Router } from "express";
import {
  verifyJWT,
  requireRole,
  requireSuperAdmin,
  requireRoleOrPermission,
} from "../middleware/auth.middleware.js";
import { studentUploadMiddleware } from "../helpers/student-storage.helper.js";
import {
  getAdminStudentDashboard,
  listAvailableMentors,
  listCourses,
  createCourse,
  updateCourse,
  listBatches,
  createBatch,
  updateBatch,
  listStudents,
  createStudent,
  bulkCreateStudents,
  getStudentDetailById,
  updateStudent,
  updateStudentStatus,
  resendStudentInvitation,
  resetStudentAccess,
  listAdminTasks,
  createAdminTask,
  archiveAdminTask,
  getTaskAssignmentSubmissions,
  evaluateTaskAssignment,
  downloadAdminTaskFile,
  markBatchAttendance,
  listAttendanceRecords,
  listAttendanceCorrectionRequests,
  reviewAttendanceCorrectionRequest,
  listAdminMeetings,
  createAdminMeeting,
  updateAdminMeeting,
  listAdminResources,
  createAdminResource,
  deleteAdminResource,
  listAnnouncements,
  publishAnnouncement,
  evaluateStudentProgress,
  listAdminSupportTickets,
  getAdminTicketDetail,
  replyAdminSupportTicket,
  getStudentPortalSettings,
  updateStudentPortalSettings,
  getStudentAuditLogs,
} from "../controllers/student-admin.controller.js";
import {
  getAdminStudentFeeDetails,
  updateAdminStudentFeePlan,
  recordAdminStudentManualPayment,
  getAdminStudentFeeAuditLogs,
  reconcileAdminStudentFeePayment,
  listAdminStudentFeePayments,
} from "../controllers/student-fee.controller.js";

const router = Router();

router.use(verifyJWT);
router.use(
  requireRole(
    "SUPER_ADMIN",
    "ADMIN",
    "MENTOR",
    "MANAGER",
    "DEVELOPER",
    "DESIGNER",
    "QA_ENGINEER",
    "EMPLOYEE"
  )
);

const requireAdminOrMentor = requireRoleOrPermission(
  ["SUPER_ADMIN", "ADMIN", "MENTOR"],
  ["students.view"]
);

// Dashboard & Mentors
router.get("/dashboard", requireAdminOrMentor, getAdminStudentDashboard);
router.get("/mentors", requireAdminOrMentor, listAvailableMentors);

// Courses & Batches
router.get("/courses", requireAdminOrMentor, listCourses);
router.post("/courses", requireRole("SUPER_ADMIN", "ADMIN"), createCourse);
router.put("/courses/:id", requireRole("SUPER_ADMIN", "ADMIN"), updateCourse);

router.get("/batches", requireAdminOrMentor, listBatches);
router.post("/batches", requireRole("SUPER_ADMIN", "ADMIN"), createBatch);
router.put("/batches/:id", requireRole("SUPER_ADMIN", "ADMIN"), updateBatch);

// Tasks
router.get("/tasks", requireAdminOrMentor, listAdminTasks);
router.post(
  "/tasks",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.tasks.manage"]),
  studentUploadMiddleware.array("referenceDocuments", 5),
  createAdminTask
);
router.patch(
  "/tasks/:id/archive",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.tasks.manage"]),
  archiveAdminTask
);
router.get("/tasks/assignments/:assignmentId", requireAdminOrMentor, getTaskAssignmentSubmissions);
router.post(
  "/tasks/assignments/:assignmentId/evaluate",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.tasks.manage"]),
  evaluateTaskAssignment
);
router.get(
  "/tasks/assignments/:assignmentId/files/:fileId/download",
  requireAdminOrMentor,
  downloadAdminTaskFile
);

// Attendance
router.get("/attendance", requireAdminOrMentor, listAttendanceRecords);
router.post(
  "/attendance/mark",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.attendance.manage"]),
  markBatchAttendance
);
router.get("/attendance/correction-requests", requireAdminOrMentor, listAttendanceCorrectionRequests);
router.patch(
  "/attendance/correction-requests/:id",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.attendance.manage"]),
  reviewAttendanceCorrectionRequest
);

// Meetings
router.get("/meetings", requireAdminOrMentor, listAdminMeetings);
router.post(
  "/meetings",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.meetings.manage"]),
  createAdminMeeting
);
router.put(
  "/meetings/:id",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.meetings.manage"]),
  updateAdminMeeting
);

// Learning Resources
router.get("/resources", requireAdminOrMentor, listAdminResources);
router.post(
  "/resources",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.resources.manage"]),
  studentUploadMiddleware.single("file"),
  createAdminResource
);
router.delete(
  "/resources/:id",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.resources.manage"]),
  deleteAdminResource
);

// Announcements
router.get("/announcements", requireAdminOrMentor, listAnnouncements);
router.post(
  "/announcements",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.announcements.manage"]),
  publishAnnouncement
);

// Support Tickets
router.get("/tickets", requireAdminOrMentor, listAdminSupportTickets);
router.get("/tickets/:ticketId", requireAdminOrMentor, getAdminTicketDetail);
router.post(
  "/tickets/:ticketId/reply",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.support.manage"]),
  replyAdminSupportTicket
);

// Super Admin Controls
router.get("/settings", requireSuperAdmin, getStudentPortalSettings);
router.put("/settings", requireSuperAdmin, updateStudentPortalSettings);
router.get("/audit-logs", requireSuperAdmin, getStudentAuditLogs);

// Student Fee Management (Admin)
router.get(
  "/fee-payments",
  requireRole("SUPER_ADMIN", "ADMIN"),
  listAdminStudentFeePayments
);
router.post(
  "/fee-payments/:paymentId/reconcile",
  requireRole("SUPER_ADMIN", "ADMIN"),
  reconcileAdminStudentFeePayment
);

// Students Directory & Individual Management
router.get("/", requireAdminOrMentor, listStudents);
router.post(
  "/",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN"], ["students.create"]),
  createStudent
);
router.post(
  "/bulk",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN"], ["students.create"]),
  bulkCreateStudents
);
router.get("/:id", requireAdminOrMentor, getStudentDetailById);
router.put(
  "/:id",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN"], ["students.edit"]),
  updateStudent
);
router.patch(
  "/:id/status",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN"], ["students.edit"]),
  updateStudentStatus
);
router.post(
  "/:id/resend-invitation",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN"], ["students.edit"]),
  resendStudentInvitation
);
router.post(
  "/:id/reset-access",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN"], ["students.edit"]),
  resetStudentAccess
);
router.post(
  "/:id/evaluate",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN", "MENTOR"], ["students.tasks.manage"]),
  evaluateStudentProgress
);

// Individual Student Fee & Audit Endpoints
router.get("/:id/fees", requireAdminOrMentor, getAdminStudentFeeDetails);
router.put(
  "/:id/fees",
  requireRole("SUPER_ADMIN", "ADMIN"),
  updateAdminStudentFeePlan
);
router.post(
  "/:id/fees/manual-payment",
  requireRole("SUPER_ADMIN", "ADMIN"),
  recordAdminStudentManualPayment
);
router.get("/:id/fees/audit-logs", requireAdminOrMentor, getAdminStudentFeeAuditLogs);

export default router;
