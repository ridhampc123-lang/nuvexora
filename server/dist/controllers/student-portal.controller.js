"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getStudentCertificates = exports.getStudentCalendar = exports.downloadStudentTicketAttachment = exports.replyStudentSupportTicket = exports.getStudentTicketDetail = exports.createStudentSupportTicket = exports.getStudentSupportTickets = exports.markAllStudentNotificationsRead = exports.markStudentNotificationRead = exports.getStudentNotifications = exports.getStudentAnnouncements = exports.getStudentProgress = exports.downloadLearningResource = exports.toggleLearningResourceCompletion = exports.getStudentLearningResources = exports.getStudentMeetings = exports.checkInWithSessionCode = exports.submitAttendanceCorrectionRequest = exports.getStudentAttendance = exports.downloadStudentTaskFile = exports.submitStudentAssignment = exports.updateStudentTaskStatus = exports.getStudentTaskDetail = exports.getStudentTasks = exports.updateStudentProfile = exports.getStudentProfile = exports.getStudentDashboard = void 0;
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const async_handler_js_1 = require("../utils/async-handler.js");
const api_error_js_1 = require("../utils/api-error.js");
const api_response_js_1 = require("../utils/api-response.js");
const student_model_js_1 = require("../models/student.model.js");
const student_course_model_js_1 = require("../models/student-course.model.js");
const student_enrollment_model_js_1 = require("../models/student-enrollment.model.js");
const student_task_model_js_1 = require("../models/student-task.model.js");
const task_assignment_model_js_1 = require("../models/task-assignment.model.js");
const task_submission_model_js_1 = require("../models/task-submission.model.js");
const task_feedback_model_js_1 = require("../models/task-feedback.model.js");
const attendance_session_model_js_1 = require("../models/attendance-session.model.js");
const attendance_record_model_js_1 = require("../models/attendance-record.model.js");
const attendance_correction_request_model_js_1 = require("../models/attendance-correction-request.model.js");
const online_meeting_model_js_1 = require("../models/online-meeting.model.js");
const learning_resource_model_js_1 = require("../models/learning-resource.model.js");
const student_announcement_model_js_1 = require("../models/student-announcement.model.js");
const student_notification_model_js_1 = require("../models/student-notification.model.js");
const student_support_ticket_model_js_1 = require("../models/student-support-ticket.model.js");
const student_ticket_message_model_js_1 = require("../models/student-ticket-message.model.js");
const certificate_service_model_js_1 = require("../models/certificate-service.model.js");
const certificate_application_model_js_1 = require("../models/certificate-application.model.js");
const certificate_payment_model_js_1 = require("../models/certificate-payment.model.js");
const certificate_model_js_1 = require("../models/certificate.model.js");
const student_portal_service_js_1 = require("../services/student-portal.service.js");
const student_storage_helper_js_1 = require("../helpers/student-storage.helper.js");
const user_model_js_1 = require("../models/user.model.js");
async function requireStudentRecord(req) {
    if (!req.user?.userId) {
        throw new api_error_js_1.ApiError(401, "Authentication required");
    }
    const student = await student_model_js_1.Student.findOne({
        $or: [{ userId: req.user.userId }, { email: req.user.email.toLowerCase() }],
    })
        .populate("courseId", "code title description durationWeeks milestones")
        .populate("batchId", "code name startDate endDate timezone scheduleDays status")
        .populate("mentorId", "name email avatar");
    if (!student) {
        throw new api_error_js_1.ApiError(404, "Student profile not found for this account.");
    }
    if (student.status === "suspended") {
        throw new api_error_js_1.ApiError(403, student.suspensionReason || "Your student account is suspended.");
    }
    if (student.status === "inactive" || student.status === "pending_activation") {
        throw new api_error_js_1.ApiError(403, `Your student account is ${student.status}.`);
    }
    return student;
}
exports.getStudentDashboard = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    await student_portal_service_js_1.StudentPortalService.syncOverdueTasks(student._id);
    // Update lastActiveAt quietly
    student_model_js_1.Student.updateOne({ _id: student._id }, { $set: { lastActiveAt: new Date() } }).catch(() => { });
    const now = new Date();
    const [progress, assignments, upcomingMeetings, announcements, recentFeedback, notifications, issuedCertificatesCount,] = await Promise.all([
        student_portal_service_js_1.StudentPortalService.computeStudentProgress(student._id),
        task_assignment_model_js_1.TaskAssignment.find({ studentId: student._id })
            .populate("taskId", "title deadline priority maxMarks isArchived")
            .sort({ dueDate: 1 })
            .lean(),
        online_meeting_model_js_1.OnlineMeeting.find({
            status: { $in: ["scheduled", "rescheduled"] },
            endTime: { $gte: now },
            $or: [
                ...(student.batchId ? [{ batchId: student.batchId._id || student.batchId }] : []),
                { assignedStudentIds: student._id },
            ],
        })
            .sort({ startTime: 1 })
            .limit(5)
            .lean(),
        student_announcement_model_js_1.StudentAnnouncement.find({
            $or: [
                { targetScope: "all_active" },
                ...(student.batchId
                    ? [{ targetScope: "batch", batchId: student.batchId._id || student.batchId }]
                    : []),
                { targetScope: { $in: ["selected_students", "individual"] }, targetStudentIds: student._id },
            ],
        })
            .sort({ isPinned: -1, createdAt: -1 })
            .limit(5)
            .lean(),
        task_feedback_model_js_1.TaskFeedback.find({ studentId: student._id })
            .populate("taskId", "title")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        student_notification_model_js_1.StudentNotification.find({ userId: req.user.userId })
            .sort({ createdAt: -1 })
            .limit(10)
            .lean(),
        certificate_model_js_1.Certificate.countDocuments({
            $or: [{ userId: req.user.userId }, { recipientEmail: student.email.toLowerCase() }],
            status: "valid",
        }),
    ]);
    const activeAssignments = assignments.filter((a) => !a.taskId?.isArchived);
    const pendingAssignments = activeAssignments.filter((a) => ["Assigned", "In Progress", "Revision Required", "Overdue"].includes(a.status));
    const completedAssignments = activeAssignments.filter((a) => a.status === "Approved");
    const upcomingDeadlines = pendingAssignments
        .filter((a) => new Date(a.dueDate) >= now)
        .slice(0, 5);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        student,
        progress,
        stats: {
            pendingAssignmentsCount: pendingAssignments.length,
            completedAssignmentsCount: completedAssignments.length,
            attendancePercentage: progress?.attendance.percentage ?? 0,
            overallProgressPercent: progress?.overallProgressPercent ?? 0,
            issuedCertificatesCount,
            unreadNotificationsCount: notifications.filter((n) => !n.isRead).length,
        },
        upcomingDeadlines,
        upcomingMeetings,
        announcements,
        recentFeedback,
        notifications,
    }, "Student dashboard retrieved successfully"));
});
exports.getStudentProfile = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, student, "Student profile retrieved"));
});
exports.updateStudentProfile = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const allowed = ["phone", "bio", "skills", "address", "emergencyContact", "timezone"];
    const update = {};
    for (const key of allowed) {
        if (req.body[key] !== undefined) {
            update[key] = req.body[key];
        }
    }
    const updated = await student_model_js_1.Student.findByIdAndUpdate(student._id, { $set: update }, { new: true, runValidators: true })
        .populate("courseId", "code title description durationWeeks")
        .populate("batchId", "code name startDate endDate timezone")
        .populate("mentorId", "name email avatar");
    if (update.phone !== undefined || update.address !== undefined || update.timezone !== undefined) {
        await user_model_js_1.User.findByIdAndUpdate(req.user.userId, {
            $set: {
                ...(update.phone !== undefined ? { phone: update.phone } : {}),
                ...(update.address !== undefined ? { address: update.address } : {}),
                ...(update.timezone !== undefined ? { timezone: update.timezone } : {}),
            },
        });
    }
    return res.status(200).json(new api_response_js_1.ApiResponse(200, updated, "Profile updated successfully"));
});
// ==================== TASKS & SUBMISSIONS ====================
exports.getStudentTasks = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    await student_portal_service_js_1.StudentPortalService.syncOverdueTasks(student._id);
    const statusFilter = req.query.status;
    const query = { studentId: student._id };
    if (statusFilter && statusFilter !== "all") {
        query.status = statusFilter;
    }
    const assignments = await task_assignment_model_js_1.TaskAssignment.find(query)
        .populate("taskId")
        .populate("currentSubmissionId")
        .sort({ dueDate: 1 })
        .lean();
    const filtered = assignments.filter((a) => a.taskId && !a.taskId.isArchived);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, filtered, "Student tasks retrieved"));
});
exports.getStudentTaskDetail = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    await student_portal_service_js_1.StudentPortalService.syncOverdueTasks(student._id);
    const assignment = await task_assignment_model_js_1.TaskAssignment.findOne({
        _id: req.params.assignmentId,
        studentId: student._id,
    })
        .populate("taskId")
        .lean();
    if (!assignment || !assignment.taskId) {
        throw new api_error_js_1.ApiError(404, "Task assignment not found");
    }
    const [submissions, feedbackHistory] = await Promise.all([
        task_submission_model_js_1.TaskSubmission.find({ assignmentId: assignment._id, studentId: student._id })
            .sort({ version: -1 })
            .lean(),
        task_feedback_model_js_1.TaskFeedback.find({ assignmentId: assignment._id, studentId: student._id })
            .sort({ createdAt: -1 })
            .lean(),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { assignment, submissions, feedbackHistory }, "Task detail retrieved"));
});
exports.updateStudentTaskStatus = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const { status } = req.body;
    if (!["In Progress"].includes(status)) {
        throw new api_error_js_1.ApiError(400, "Students can only transition a task to In Progress.");
    }
    const assignment = await task_assignment_model_js_1.TaskAssignment.findOne({
        _id: req.params.assignmentId,
        studentId: student._id,
    });
    if (!assignment) {
        throw new api_error_js_1.ApiError(404, "Task assignment not found");
    }
    if (!["Assigned", "Overdue"].includes(assignment.status)) {
        throw new api_error_js_1.ApiError(400, `Cannot move task from ${assignment.status} to In Progress.`);
    }
    assignment.status = "In Progress";
    await assignment.save();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, assignment, "Task marked In Progress"));
});
exports.submitStudentAssignment = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const assignment = await task_assignment_model_js_1.TaskAssignment.findOne({
        _id: req.params.assignmentId,
        studentId: student._id,
    });
    if (!assignment) {
        throw new api_error_js_1.ApiError(404, "Task assignment not found");
    }
    if (assignment.status === "Approved") {
        throw new api_error_js_1.ApiError(400, "This task has already been approved.");
    }
    const task = await student_task_model_js_1.StudentTask.findById(assignment.taskId);
    if (!task || task.isArchived) {
        throw new api_error_js_1.ApiError(404, "Task no longer exists");
    }
    const files = req.files || [];
    const comments = String(req.body.comments || "").trim();
    if (files.length === 0 && !comments) {
        throw new api_error_js_1.ApiError(400, "Please upload at least one file or provide submission comments.");
    }
    const settings = await student_portal_service_js_1.StudentPortalService.getSettings();
    const savedFiles = files.map((file) => (0, student_storage_helper_js_1.saveStudentPrivateFile)("submissions", `${student._id.toString()}_${assignment._id.toString()}`, file, settings.maxUploadSizeMb, task.allowedFileTypes));
    const latestSub = await task_submission_model_js_1.TaskSubmission.findOne({ assignmentId: assignment._id })
        .sort({ version: -1 })
        .select("version")
        .lean();
    const nextVersion = (latestSub?.version || 0) + 1;
    const isResubmission = assignment.status === "Revision Required" || nextVersion > 1;
    const submission = await task_submission_model_js_1.TaskSubmission.create({
        assignmentId: assignment._id,
        taskId: task._id,
        studentId: student._id,
        version: nextVersion,
        comments,
        files: savedFiles,
        submittedAt: new Date(),
        statusAtSubmission: isResubmission ? "Resubmitted" : "Submitted",
    });
    assignment.status = isResubmission ? "Resubmitted" : "Submitted";
    assignment.currentSubmissionId = submission._id;
    assignment.submittedAt = new Date();
    await assignment.save();
    await student_portal_service_js_1.StudentPortalService.logAudit({
        actorUserId: req.user.userId,
        actorName: student.name,
        actorRole: "STUDENT",
        studentId: student._id,
        action: isResubmission ? "TASK_RESUBMITTED" : "TASK_SUBMITTED",
        entityType: "TaskSubmission",
        entityId: submission._id.toString(),
        details: { taskId: task._id.toString(), version: nextVersion, fileCount: savedFiles.length },
        ipAddress: req.ip,
    });
    return res.status(201).json(new api_response_js_1.ApiResponse(201, { assignment, submission }, isResubmission ? "Assignment resubmitted successfully" : "Assignment submitted successfully"));
});
exports.downloadStudentTaskFile = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const { fileId } = req.params;
    const { type, assignmentId } = req.query;
    const assignment = await task_assignment_model_js_1.TaskAssignment.findOne({
        _id: assignmentId,
        studentId: student._id,
    }).populate("taskId");
    if (!assignment) {
        throw new api_error_js_1.ApiError(403, "Unauthorized access to task file.");
    }
    let fileMeta = null;
    if (type === "reference") {
        const task = assignment.taskId;
        fileMeta = (task?.referenceDocuments || []).find((f) => f.fileId === fileId);
    }
    else {
        const submissions = await task_submission_model_js_1.TaskSubmission.find({
            assignmentId: assignment._id,
            studentId: student._id,
        }).lean();
        for (const s of submissions) {
            const match = (s.files || []).find((f) => f.fileId === fileId);
            if (match) {
                fileMeta = match;
                break;
            }
        }
    }
    if (!fileMeta) {
        throw new api_error_js_1.ApiError(404, "File not found.");
    }
    const fullPath = (0, student_storage_helper_js_1.resolveStudentPrivateFilePath)(fileMeta.relativePath);
    res.setHeader("Content-Disposition", `attachment; filename="${fileMeta.originalName}"`);
    res.setHeader("Content-Type", fileMeta.mimeType || "application/octet-stream");
    return fs_1.default.createReadStream(fullPath).pipe(res);
});
// ==================== ATTENDANCE ====================
exports.getStudentAttendance = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const month = req.query.month; // YYYY-MM
    const recordFilter = { studentId: student._id };
    if (month && /^\d{4}-\d{2}$/.test(month)) {
        recordFilter.date = { $regex: `^${month}` };
    }
    const [records, correctionRequests, progress] = await Promise.all([
        attendance_record_model_js_1.AttendanceRecord.find(recordFilter)
            .populate("sessionId", "title date scheduledStartTime scheduledEndTime")
            .sort({ date: -1 })
            .lean(),
        attendance_correction_request_model_js_1.AttendanceCorrectionRequest.find({ studentId: student._id })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean(),
        student_portal_service_js_1.StudentPortalService.computeStudentProgress(student._id),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        summary: progress?.attendance || {
            totalSessions: 0,
            recordedSessions: 0,
            present: 0,
            late: 0,
            absent: 0,
            excused: 0,
            percentage: 0,
        },
        records,
        correctionRequests,
    }, "Student attendance retrieved"));
});
exports.submitAttendanceCorrectionRequest = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const settings = await student_portal_service_js_1.StudentPortalService.getSettings();
    if (!settings.allowStudentCorrectionRequests) {
        throw new api_error_js_1.ApiError(403, "Attendance correction requests are currently disabled by administration.");
    }
    const { attendanceRecordId, date, requestedStatus, reason } = req.body;
    if (!date || !requestedStatus || !reason) {
        throw new api_error_js_1.ApiError(400, "Date, requested status, and reason are required.");
    }
    let currentStatus = "Absent";
    let sessionId = undefined;
    if (attendanceRecordId) {
        const rec = await attendance_record_model_js_1.AttendanceRecord.findOne({
            _id: attendanceRecordId,
            studentId: student._id,
        });
        if (!rec)
            throw new api_error_js_1.ApiError(404, "Attendance record not found.");
        currentStatus = rec.status;
        sessionId = rec.sessionId;
    }
    const reqDoc = await attendance_correction_request_model_js_1.AttendanceCorrectionRequest.create({
        attendanceRecordId: attendanceRecordId || undefined,
        sessionId,
        studentId: student._id,
        date,
        currentStatus,
        requestedStatus,
        reason: String(reason).trim(),
    });
    return res
        .status(201)
        .json(new api_response_js_1.ApiResponse(201, reqDoc, "Attendance correction request submitted"));
});
exports.checkInWithSessionCode = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const { sessionId, code } = req.body;
    if (!sessionId || !code) {
        throw new api_error_js_1.ApiError(400, "Session ID and check-in code are required.");
    }
    if (!student.batchId) {
        throw new api_error_js_1.ApiError(400, "You are not assigned to a batch.");
    }
    const batchId = student.batchId._id || student.batchId;
    const session = await attendance_session_model_js_1.AttendanceSession.findOne({
        _id: sessionId,
        batchId,
    }).select("+checkInCodeHash");
    if (!session || !session.checkInCodeHash) {
        throw new api_error_js_1.ApiError(404, "Check-in code is not active for this session.");
    }
    if (session.checkInCodeExpiresAt && session.checkInCodeExpiresAt < new Date()) {
        throw new api_error_js_1.ApiError(400, "Check-in code has expired.");
    }
    const providedHash = crypto_1.default.createHash("sha256").update(String(code).trim()).digest("hex");
    if (providedHash !== session.checkInCodeHash) {
        throw new api_error_js_1.ApiError(400, "Invalid check-in code.");
    }
    const existing = await attendance_record_model_js_1.AttendanceRecord.findOne({
        sessionId: session._id,
        studentId: student._id,
    });
    if (existing) {
        throw new api_error_js_1.ApiError(409, "Attendance is already recorded for this session.");
    }
    const record = await attendance_record_model_js_1.AttendanceRecord.create({
        sessionId: session._id,
        studentId: student._id,
        batchId,
        date: session.date,
        status: "Present",
        remarks: "Checked in via session code",
        markedBy: req.user.userId,
        markedAt: new Date(),
        checkedInViaCode: true,
        history: [
            {
                newStatus: "Present",
                reason: "Verified session check-in code",
                changedBy: req.user.userId,
                changedByName: student.name,
                changedAt: new Date(),
            },
        ],
    });
    return res.status(201).json(new api_response_js_1.ApiResponse(201, record, "Attendance checked in successfully"));
});
// ==================== MEETINGS ====================
exports.getStudentMeetings = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const batchId = student.batchId ? student.batchId._id || student.batchId : null;
    const courseId = student.courseId ? student.courseId._id || student.courseId : null;
    const meetings = await online_meeting_model_js_1.OnlineMeeting.find({
        status: { $ne: "cancelled" },
        $or: [
            ...(batchId ? [{ batchId }] : []),
            ...(courseId ? [{ courseId, batchId: null, assignedStudentIds: { $size: 0 } }] : []),
            { assignedStudentIds: student._id },
        ],
    })
        .sort({ startTime: 1 })
        .lean();
    const now = new Date();
    const upcoming = meetings.filter((m) => new Date(m.endTime) >= now);
    const past = meetings.filter((m) => new Date(m.endTime) < now).reverse();
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, { upcoming, past, all: meetings }, "Meetings retrieved"));
});
// ==================== LEARNING RESOURCES ====================
exports.getStudentLearningResources = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const batchId = student.batchId ? student.batchId._id || student.batchId : null;
    const courseId = student.courseId ? student.courseId._id || student.courseId : null;
    const resources = await learning_resource_model_js_1.LearningResource.find({
        isPublished: true,
        $or: [
            { accessScope: "all_students" },
            ...(courseId ? [{ accessScope: "course", courseId }] : []),
            ...(batchId ? [{ accessScope: "batch", batchId }] : []),
            { accessScope: "selected_students", allowedStudentIds: student._id },
        ],
    })
        .populate("courseId", "title code")
        .populate("batchId", "name code")
        .sort({ createdAt: -1 })
        .lean();
    const mapped = resources.map((r) => ({
        ...r,
        isCompleted: (r.completedByStudentIds || []).some((id) => id.toString() === student._id.toString()),
    }));
    return res.status(200).json(new api_response_js_1.ApiResponse(200, mapped, "Learning resources retrieved"));
});
exports.toggleLearningResourceCompletion = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const resource = await learning_resource_model_js_1.LearningResource.findById(req.params.resourceId);
    if (!resource || !resource.isPublished) {
        throw new api_error_js_1.ApiError(404, "Learning resource not found");
    }
    const already = resource.completedByStudentIds.some((id) => id.toString() === student._id.toString());
    if (already) {
        resource.completedByStudentIds = resource.completedByStudentIds.filter((id) => id.toString() !== student._id.toString());
    }
    else {
        resource.completedByStudentIds.push(student._id);
    }
    await resource.save();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { resourceId: resource._id, isCompleted: !already }, !already ? "Marked resource as completed" : "Marked resource as incomplete"));
});
exports.downloadLearningResource = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const resource = await learning_resource_model_js_1.LearningResource.findById(req.params.resourceId).lean();
    if (!resource || !resource.isPublished || !resource.file) {
        throw new api_error_js_1.ApiError(404, "Downloadable resource not found");
    }
    const batchId = student.batchId ? (student.batchId._id || student.batchId).toString() : null;
    const courseId = student.courseId ? (student.courseId._id || student.courseId).toString() : null;
    const authorized = resource.accessScope === "all_students" ||
        (resource.accessScope === "course" && resource.courseId?.toString() === courseId) ||
        (resource.accessScope === "batch" && resource.batchId?.toString() === batchId) ||
        (resource.accessScope === "selected_students" &&
            (resource.allowedStudentIds || []).some((id) => id.toString() === student._id.toString()));
    if (!authorized) {
        throw new api_error_js_1.ApiError(403, "You are not authorized to access this resource.");
    }
    const fullPath = (0, student_storage_helper_js_1.resolveStudentPrivateFilePath)(resource.file.relativePath);
    res.setHeader("Content-Disposition", `attachment; filename="${resource.file.originalName}"`);
    res.setHeader("Content-Type", resource.file.mimeType || "application/octet-stream");
    return fs_1.default.createReadStream(fullPath).pipe(res);
});
// ==================== PROGRESS ====================
exports.getStudentProgress = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    await student_portal_service_js_1.StudentPortalService.syncOverdueTasks(student._id);
    const [progress, course, enrollment, feedbacks] = await Promise.all([
        student_portal_service_js_1.StudentPortalService.computeStudentProgress(student._id),
        student.courseId ? student_course_model_js_1.StudentCourse.findById(student.courseId._id || student.courseId).lean() : null,
        student.courseId
            ? student_enrollment_model_js_1.StudentEnrollment.findOne({
                studentId: student._id,
                courseId: student.courseId._id || student.courseId,
            }).lean()
            : null,
        task_feedback_model_js_1.TaskFeedback.find({ studentId: student._id })
            .populate("taskId", "title maxMarks")
            .sort({ createdAt: -1 })
            .lean(),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        progress,
        course,
        completedMilestones: enrollment?.completedMilestones || [],
        feedbacks,
    }, "Student progress retrieved"));
});
// ==================== ANNOUNCEMENTS & NOTIFICATIONS ====================
exports.getStudentAnnouncements = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const batchId = student.batchId ? student.batchId._id || student.batchId : null;
    const announcements = await student_announcement_model_js_1.StudentAnnouncement.find({
        $or: [
            { targetScope: "all_active" },
            ...(batchId ? [{ targetScope: "batch", batchId }] : []),
            { targetScope: { $in: ["selected_students", "individual"] }, targetStudentIds: student._id },
        ],
    })
        .sort({ isPinned: -1, createdAt: -1 })
        .limit(50)
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, announcements, "Announcements retrieved"));
});
exports.getStudentNotifications = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    await requireStudentRecord(req);
    const notifications = await student_notification_model_js_1.StudentNotification.find({ userId: req.user.userId })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, notifications, "Notifications retrieved"));
});
exports.markStudentNotificationRead = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    await requireStudentRecord(req);
    const updated = await student_notification_model_js_1.StudentNotification.findOneAndUpdate({ _id: req.params.id, userId: req.user.userId }, { $set: { isRead: true, readAt: new Date() } }, { new: true });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, updated, "Notification marked as read"));
});
exports.markAllStudentNotificationsRead = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    await requireStudentRecord(req);
    await student_notification_model_js_1.StudentNotification.updateMany({ userId: req.user.userId, isRead: false }, { $set: { isRead: true, readAt: new Date() } });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, null, "All notifications marked as read"));
});
// ==================== SUPPORT TICKETS ====================
exports.getStudentSupportTickets = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const tickets = await student_support_ticket_model_js_1.StudentSupportTicket.find({ studentId: student._id })
        .sort({ lastReplyAt: -1, createdAt: -1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, tickets, "Support tickets retrieved"));
});
exports.createStudentSupportTicket = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const { subject, category, description, priority } = req.body;
    if (!subject || !description) {
        throw new api_error_js_1.ApiError(400, "Subject and description are required.");
    }
    const files = req.files || [];
    const attachments = files.map((f) => (0, student_storage_helper_js_1.saveStudentPrivateFile)("tickets", student._id.toString(), f, 10));
    const ticketNumber = `TKT-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
    const ticket = await student_support_ticket_model_js_1.StudentSupportTicket.create({
        ticketNumber,
        studentId: student._id,
        userId: req.user.userId,
        subject: String(subject).trim(),
        category: category || "Academic",
        description: String(description).trim(),
        priority: priority || "medium",
        status: "Open",
        assignedTo: student.mentorId?._id || student.mentorId || undefined,
        attachments,
        lastReplyAt: new Date(),
    });
    await student_ticket_message_model_js_1.StudentTicketMessage.create({
        ticketId: ticket._id,
        senderUserId: req.user.userId,
        senderName: student.name,
        senderRole: "STUDENT",
        message: String(description).trim(),
        attachments,
    });
    return res.status(201).json(new api_response_js_1.ApiResponse(201, ticket, "Support ticket created"));
});
exports.getStudentTicketDetail = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const ticket = await student_support_ticket_model_js_1.StudentSupportTicket.findOne({
        _id: req.params.ticketId,
        studentId: student._id,
    }).lean();
    if (!ticket) {
        throw new api_error_js_1.ApiError(404, "Support ticket not found.");
    }
    const messages = await student_ticket_message_model_js_1.StudentTicketMessage.find({ ticketId: ticket._id })
        .sort({ createdAt: 1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { ticket, messages }, "Ticket detail retrieved"));
});
exports.replyStudentSupportTicket = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const ticket = await student_support_ticket_model_js_1.StudentSupportTicket.findOne({
        _id: req.params.ticketId,
        studentId: student._id,
    });
    if (!ticket) {
        throw new api_error_js_1.ApiError(404, "Support ticket not found.");
    }
    if (ticket.status === "Closed") {
        throw new api_error_js_1.ApiError(400, "Cannot reply to a closed ticket.");
    }
    const messageText = String(req.body.message || "").trim();
    const files = req.files || [];
    if (!messageText && files.length === 0) {
        throw new api_error_js_1.ApiError(400, "Message or attachment is required.");
    }
    const attachments = files.map((f) => (0, student_storage_helper_js_1.saveStudentPrivateFile)("tickets", student._id.toString(), f, 10));
    const msg = await student_ticket_message_model_js_1.StudentTicketMessage.create({
        ticketId: ticket._id,
        senderUserId: req.user.userId,
        senderName: student.name,
        senderRole: "STUDENT",
        message: messageText || "Attached file(s)",
        attachments,
    });
    if (ticket.status === "Waiting for Student" || ticket.status === "Resolved") {
        ticket.status = "In Progress";
    }
    ticket.lastReplyAt = new Date();
    await ticket.save();
    return res.status(201).json(new api_response_js_1.ApiResponse(201, msg, "Reply sent"));
});
exports.downloadStudentTicketAttachment = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const ticket = await student_support_ticket_model_js_1.StudentSupportTicket.findOne({
        _id: req.params.ticketId,
        studentId: student._id,
    }).lean();
    if (!ticket) {
        throw new api_error_js_1.ApiError(403, "Unauthorized access to ticket attachment.");
    }
    const messages = await student_ticket_message_model_js_1.StudentTicketMessage.find({ ticketId: ticket._id }).lean();
    let fileMeta = (ticket.attachments || []).find((a) => a.fileId === req.params.fileId);
    if (!fileMeta) {
        for (const m of messages) {
            const found = (m.attachments || []).find((a) => a.fileId === req.params.fileId);
            if (found) {
                fileMeta = found;
                break;
            }
        }
    }
    if (!fileMeta) {
        throw new api_error_js_1.ApiError(404, "Attachment not found.");
    }
    const fullPath = (0, student_storage_helper_js_1.resolveStudentPrivateFilePath)(fileMeta.relativePath);
    res.setHeader("Content-Disposition", `attachment; filename="${fileMeta.originalName}"`);
    res.setHeader("Content-Type", fileMeta.mimeType || "application/octet-stream");
    return fs_1.default.createReadStream(fullPath).pipe(res);
});
// ==================== CALENDAR ====================
exports.getStudentCalendar = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const batchId = student.batchId ? student.batchId._id || student.batchId : null;
    const [assignments, meetings, sessions, announcements] = await Promise.all([
        task_assignment_model_js_1.TaskAssignment.find({ studentId: student._id })
            .populate("taskId", "title priority isArchived")
            .lean(),
        online_meeting_model_js_1.OnlineMeeting.find({
            status: { $ne: "cancelled" },
            $or: [
                ...(batchId ? [{ batchId }] : []),
                { assignedStudentIds: student._id },
            ],
        }).lean(),
        batchId ? attendance_session_model_js_1.AttendanceSession.find({ batchId }).lean() : Promise.resolve([]),
        student_announcement_model_js_1.StudentAnnouncement.find({
            priority: { $in: ["important", "urgent"] },
            $or: [
                { targetScope: "all_active" },
                ...(batchId ? [{ targetScope: "batch", batchId }] : []),
                { targetScope: { $in: ["selected_students", "individual"] }, targetStudentIds: student._id },
            ],
        })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean(),
    ]);
    const events = [];
    for (const a of assignments) {
        if (a.taskId && !a.taskId.isArchived) {
            events.push({
                id: `task_${a._id}`,
                title: `Deadline: ${a.taskId.title}`,
                date: new Date(a.dueDate).toISOString(),
                type: "deadline",
                status: a.status,
                meta: { assignmentId: a._id, priority: a.taskId.priority },
            });
        }
    }
    for (const m of meetings) {
        events.push({
            id: `meeting_${m._id}`,
            title: m.title,
            date: new Date(m.startTime).toISOString(),
            endDate: new Date(m.endTime).toISOString(),
            type: "meeting",
            status: m.status,
            meta: { platform: m.platform, meetingUrl: m.meetingUrl },
        });
    }
    for (const s of sessions) {
        events.push({
            id: `session_${s._id}`,
            title: `Session: ${s.title}`,
            date: new Date(s.sessionDate).toISOString(),
            type: "session",
            meta: { scheduledStartTime: s.scheduledStartTime, scheduledEndTime: s.scheduledEndTime },
        });
    }
    for (const ann of announcements) {
        events.push({
            id: `ann_${ann._id}`,
            title: `Announcement: ${ann.title}`,
            date: new Date(ann.createdAt).toISOString(),
            type: "announcement",
            meta: { priority: ann.priority },
        });
    }
    events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    return res.status(200).json(new api_response_js_1.ApiResponse(200, events, "Calendar events retrieved"));
});
// ==================== CERTIFICATES INTEGRATION ====================
exports.getStudentCertificates = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await requireStudentRecord(req);
    const email = student.email.toLowerCase();
    const userId = req.user.userId;
    const [services, applications, payments, certificates] = await Promise.all([
        certificate_service_model_js_1.CertificateService.find({ isActive: true, isDeleted: false })
            .populate("categoryId", "name")
            .select("title slug code courseName description basePricePaise formatPricing durations instantIssuance")
            .sort({ createdAt: -1 })
            .lean(),
        certificate_application_model_js_1.CertificateApplication.find({
            $or: [{ userId }, { email }],
            isDeleted: false,
        })
            .populate("serviceId", "title courseName")
            .sort({ createdAt: -1 })
            .lean(),
        certificate_payment_model_js_1.CertificatePayment.find({
            $or: [{ userId }, { applicantEmail: email }],
        })
            .sort({ createdAt: -1 })
            .lean(),
        certificate_model_js_1.Certificate.find({
            $or: [{ userId }, { recipientEmail: email }],
        })
            .sort({ issuedAt: -1 })
            .lean(),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        services,
        applications,
        payments,
        certificates,
        enrollmentStatus: student.status,
    }, "Certificate records retrieved"));
});
