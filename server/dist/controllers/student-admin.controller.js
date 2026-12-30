"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getStudentAuditLogs = exports.updateStudentPortalSettings = exports.getStudentPortalSettings = exports.replyAdminSupportTicket = exports.getAdminTicketDetail = exports.listAdminSupportTickets = exports.evaluateStudentProgress = exports.publishAnnouncement = exports.listAnnouncements = exports.deleteAdminResource = exports.createAdminResource = exports.listAdminResources = exports.updateAdminMeeting = exports.createAdminMeeting = exports.listAdminMeetings = exports.reviewAttendanceCorrectionRequest = exports.listAttendanceCorrectionRequests = exports.listAttendanceRecords = exports.markBatchAttendance = exports.downloadAdminTaskFile = exports.evaluateTaskAssignment = exports.getTaskAssignmentSubmissions = exports.archiveAdminTask = exports.createAdminTask = exports.listAdminTasks = exports.resetStudentAccess = exports.resendStudentInvitation = exports.updateStudentStatus = exports.updateStudent = exports.getStudentDetailById = exports.bulkCreateStudents = exports.createStudent = exports.listStudents = exports.updateBatch = exports.createBatch = exports.listBatches = exports.updateCourse = exports.createCourse = exports.listCourses = exports.listAvailableMentors = exports.getAdminStudentDashboard = void 0;
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = __importDefault(require("fs"));
const async_handler_js_1 = require("../utils/async-handler.js");
const api_error_js_1 = require("../utils/api-error.js");
const api_response_js_1 = require("../utils/api-response.js");
const user_model_js_1 = require("../models/user.model.js");
const refresh_token_model_js_1 = require("../models/refresh-token.model.js");
const student_model_js_1 = require("../models/student.model.js");
const student_invitation_model_js_1 = require("../models/student-invitation.model.js");
const student_course_model_js_1 = require("../models/student-course.model.js");
const student_batch_model_js_1 = require("../models/student-batch.model.js");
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
const student_support_ticket_model_js_1 = require("../models/student-support-ticket.model.js");
const student_ticket_message_model_js_1 = require("../models/student-ticket-message.model.js");
const student_progress_model_js_1 = require("../models/student-progress.model.js");
const student_audit_log_model_js_1 = require("../models/student-audit-log.model.js");
const student_fee_plan_model_js_1 = require("../models/student-fee-plan.model.js");
const student_fee_payment_model_js_1 = require("../models/student-fee-payment.model.js");
const student_fee_audit_log_model_js_1 = require("../models/student-fee-audit-log.model.js");
const student_fee_service_js_1 = require("../services/student-fee.service.js");
const student_portal_service_js_1 = require("../services/student-portal.service.js");
const student_email_service_js_1 = require("../services/student-email.service.js");
const student_storage_helper_js_1 = require("../helpers/student-storage.helper.js");
function isAdminOrSuperAdmin(req) {
    const role = req.user?.role;
    return role === "SUPER_ADMIN" || role === "ADMIN";
}
function getClientBaseUrl() {
    return (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/$/, "");
}
async function getMentorBatchIds(userId) {
    const batches = await student_batch_model_js_1.StudentBatch.find({ mentorId: userId }).select("_id").lean();
    return batches.map((b) => b._id);
}
async function getScopedStudentIds(req) {
    if (isAdminOrSuperAdmin(req))
        return null; // Unrestricted
    const mentorBatchIds = await getMentorBatchIds(req.user.userId);
    const students = await student_model_js_1.Student.find({
        $or: [
            { mentorId: req.user.userId },
            ...(mentorBatchIds.length > 0 ? [{ batchId: { $in: mentorBatchIds } }] : []),
        ],
    })
        .select("_id")
        .lean();
    return students.map((s) => s._id);
}
async function assertStudentAccess(req, studentId) {
    const student = await student_model_js_1.Student.findById(studentId);
    if (!student)
        throw new api_error_js_1.ApiError(404, "Student not found");
    if (isAdminOrSuperAdmin(req))
        return student;
    const isDirectMentor = student.mentorId?.toString() === req.user.userId;
    let isBatchMentor = false;
    if (student.batchId) {
        const batch = await student_batch_model_js_1.StudentBatch.findById(student.batchId).select("mentorId").lean();
        isBatchMentor = batch?.mentorId?.toString() === req.user.userId;
    }
    if (!isDirectMentor && !isBatchMentor) {
        throw new api_error_js_1.ApiError(403, "Access denied. You are not assigned as mentor for this student.");
    }
    return student;
}
// ==================== DASHBOARD & MENTORS ====================
exports.getAdminStudentDashboard = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    await student_portal_service_js_1.StudentPortalService.syncOverdueTasks();
    const scopedStudentIds = await getScopedStudentIds(req);
    const studentFilter = scopedStudentIds ? { _id: { $in: scopedStudentIds } } : {};
    const taskFilter = scopedStudentIds ? { studentId: { $in: scopedStudentIds } } : {};
    const [totalStudents, activeStudents, inactiveStudents, suspendedStudents, pendingActivationStudents, totalBatches, pendingTasks, submittedTasks, overdueTasks, attendanceRecords, upcomingMeetings, openTickets, feePlans, feePayments,] = await Promise.all([
        student_model_js_1.Student.countDocuments(studentFilter),
        student_model_js_1.Student.countDocuments({ ...studentFilter, status: "active" }),
        student_model_js_1.Student.countDocuments({ ...studentFilter, status: "inactive" }),
        student_model_js_1.Student.countDocuments({ ...studentFilter, status: "suspended" }),
        student_model_js_1.Student.countDocuments({ ...studentFilter, status: "pending_activation" }),
        isAdminOrSuperAdmin(req)
            ? student_batch_model_js_1.StudentBatch.countDocuments({ status: { $ne: "archived" } })
            : student_batch_model_js_1.StudentBatch.countDocuments({ mentorId: req.user.userId, status: { $ne: "archived" } }),
        task_assignment_model_js_1.TaskAssignment.countDocuments({
            ...taskFilter,
            status: { $in: ["Assigned", "In Progress", "Revision Required"] },
        }),
        task_assignment_model_js_1.TaskAssignment.countDocuments({
            ...taskFilter,
            status: { $in: ["Submitted", "Under Review", "Resubmitted"] },
        }),
        task_assignment_model_js_1.TaskAssignment.countDocuments({ ...taskFilter, status: "Overdue" }),
        attendance_record_model_js_1.AttendanceRecord.find(taskFilter).select("status").lean(),
        online_meeting_model_js_1.OnlineMeeting.countDocuments({
            status: { $in: ["scheduled", "rescheduled"] },
            endTime: { $gte: new Date() },
            ...(isAdminOrSuperAdmin(req) ? {} : { hostId: req.user.userId }),
        }),
        student_support_ticket_model_js_1.StudentSupportTicket.countDocuments({
            ...taskFilter,
            status: { $in: ["Open", "In Progress", "Waiting for Student"] },
        }),
        student_fee_plan_model_js_1.StudentFeePlan.find().select("totalAmountInr paidAmountInr pendingAmountInr").lean(),
        student_fee_payment_model_js_1.StudentFeePayment.find()
            .select("studentName studentCode phaseTitle amountInr status paymentSource createdAt")
            .sort({ createdAt: -1 })
            .limit(15)
            .lean(),
    ]);
    const presentOrLate = attendanceRecords.filter((r) => r.status === "Present" || r.status === "Late").length;
    const averageAttendance = attendanceRecords.length > 0
        ? Math.round((presentOrLate / attendanceRecords.length) * 100)
        : 0;
    const totalAssignedFeeInr = feePlans.reduce((s, p) => s + (p.totalAmountInr || 0), 0);
    const totalEarningsInr = feePlans.reduce((s, p) => s + (p.paidAmountInr || 0), 0);
    const pendingDuesInr = feePlans.reduce((s, p) => s + (p.pendingAmountInr || 0), 0);
    const [successfulPaymentsCount, failedPaymentsCount, pendingPaymentsCount, failedPaymentsAgg] = await Promise.all([
        student_fee_payment_model_js_1.StudentFeePayment.countDocuments({ status: "captured" }),
        student_fee_payment_model_js_1.StudentFeePayment.countDocuments({ status: "failed" }),
        student_fee_payment_model_js_1.StudentFeePayment.countDocuments({ status: { $in: ["created", "pending", "authorized"] } }),
        student_fee_payment_model_js_1.StudentFeePayment.aggregate([
            { $match: { status: "failed" } },
            { $group: { _id: null, total: { $sum: "$amountInr" } } },
        ]),
    ]);
    const failedPaymentsInr = failedPaymentsAgg?.[0]?.total || 0;
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        totalStudents,
        activeStudents,
        inactiveStudents,
        suspendedStudents,
        pendingActivationStudents,
        totalBatches,
        pendingTasks,
        submittedTasks,
        overdueTasks,
        averageAttendance,
        upcomingMeetings,
        openTickets,
        totalAssignedFeeInr,
        totalEarningsInr,
        pendingDuesInr,
        successfulPaymentsCount,
        failedPaymentsCount,
        failedPaymentsInr,
        pendingPaymentsCount,
        recentFeePayments: feePayments,
    }, "Student dashboard metrics retrieved"));
});
exports.listAvailableMentors = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const mentors = await user_model_js_1.User.find({
        role: { $in: ["MENTOR", "ADMIN", "SUPER_ADMIN", "MANAGER", "DEVELOPER", "DESIGNER", "QA_ENGINEER", "EMPLOYEE"] },
        status: "active",
    })
        .select("_id name email role avatar")
        .sort({ name: 1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, mentors, "Mentors retrieved"));
});
// ==================== COURSES & BATCHES ====================
exports.listCourses = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const courses = await student_course_model_js_1.StudentCourse.find().sort({ createdAt: -1 }).lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, courses, "Courses retrieved"));
});
exports.createCourse = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { code, title, description, durationWeeks, milestones } = req.body;
    if (!code || !title)
        throw new api_error_js_1.ApiError(400, "Course code and title are required.");
    const exists = await student_course_model_js_1.StudentCourse.findOne({ code: String(code).toUpperCase().trim() });
    if (exists)
        throw new api_error_js_1.ApiError(409, "A course with this code already exists.");
    const course = await student_course_model_js_1.StudentCourse.create({
        code: String(code).toUpperCase().trim(),
        title: String(title).trim(),
        description: description || "",
        durationWeeks: Number(durationWeeks) || 12,
        milestones: Array.isArray(milestones) ? milestones : [],
        createdBy: req.user.userId,
    });
    return res.status(201).json(new api_response_js_1.ApiResponse(201, course, "Course created"));
});
exports.updateCourse = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const course = await student_course_model_js_1.StudentCourse.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
    if (!course)
        throw new api_error_js_1.ApiError(404, "Course not found");
    return res.status(200).json(new api_response_js_1.ApiResponse(200, course, "Course updated"));
});
exports.listBatches = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const filter = {};
    if (!isAdminOrSuperAdmin(req)) {
        filter.mentorId = req.user.userId;
    }
    const batches = await student_batch_model_js_1.StudentBatch.find(filter)
        .populate("courseId", "code title")
        .populate("mentorId", "name email")
        .sort({ createdAt: -1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, batches, "Batches retrieved"));
});
exports.createBatch = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { code, name, courseId, mentorId, startDate, endDate, timezone, scheduleDays, maxCapacity } = req.body;
    if (!code || !name || !courseId || !startDate) {
        throw new api_error_js_1.ApiError(400, "Code, name, course, and start date are required.");
    }
    const exists = await student_batch_model_js_1.StudentBatch.findOne({ code: String(code).toUpperCase().trim() });
    if (exists)
        throw new api_error_js_1.ApiError(409, "A batch with this code already exists.");
    const batch = await student_batch_model_js_1.StudentBatch.create({
        code: String(code).toUpperCase().trim(),
        name: String(name).trim(),
        courseId,
        mentorId: mentorId || undefined,
        startDate: new Date(startDate),
        endDate: endDate ? new Date(endDate) : undefined,
        timezone: timezone || "Asia/Kolkata",
        scheduleDays: Array.isArray(scheduleDays) ? scheduleDays : [],
        maxCapacity: Number(maxCapacity) || 50,
        createdBy: req.user.userId,
    });
    return res.status(201).json(new api_response_js_1.ApiResponse(201, batch, "Batch created"));
});
exports.updateBatch = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const batch = await student_batch_model_js_1.StudentBatch.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
    if (!batch)
        throw new api_error_js_1.ApiError(404, "Batch not found");
    return res.status(200).json(new api_response_js_1.ApiResponse(200, batch, "Batch updated"));
});
// ==================== STUDENTS CRUD & INVITATIONS ====================
async function provisionStudentAccount(params) {
    const cleanEmail = params.email.toLowerCase().trim();
    const [existingUser, existingStudent] = await Promise.all([
        user_model_js_1.User.findOne({ email: cleanEmail }),
        student_model_js_1.Student.findOne({ email: cleanEmail }),
    ]);
    if (existingStudent || existingUser) {
        throw new api_error_js_1.ApiError(409, `An account with email "${cleanEmail}" already exists.`);
    }
    const studentCode = await student_portal_service_js_1.StudentPortalService.generateUniqueStudentId();
    const rawToken = crypto_1.default.randomBytes(32).toString("hex");
    const tokenHash = crypto_1.default.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours
    const user = await user_model_js_1.User.create({
        name: params.name.trim(),
        email: cleanEmail,
        password: crypto_1.default.randomBytes(32).toString("hex"), // Random unusable secret until activated
        role: "STUDENT",
        phone: params.phone || "",
        timezone: params.timezone || "Asia/Kolkata",
        status: "active",
        isEmailVerified: false,
        activationToken: tokenHash,
        activationExpires: expiresAt,
    });
    const student = await student_model_js_1.Student.create({
        studentId: studentCode,
        userId: user._id,
        name: params.name.trim(),
        email: cleanEmail,
        phone: params.phone || "",
        collegeName: params.collegeName || "",
        semester: params.semester || "",
        fieldOfStudy: params.fieldOfStudy || "",
        mode: params.mode === "offline" ? "offline" : "online",
        timeSlot: params.timeSlot || "",
        skills: Array.isArray(params.skills) ? params.skills : [],
        bio: params.bio || "",
        courseId: params.courseId || undefined,
        batchId: params.batchId || undefined,
        mentorId: params.mentorId || undefined,
        joiningDate: params.joiningDate ? new Date(params.joiningDate) : new Date(),
        completionDate: params.completionDate ? new Date(params.completionDate) : undefined,
        status: "pending_activation",
        timezone: params.timezone || "Asia/Kolkata",
        createdBy: params.actorUserId,
    });
    if (params.courseId) {
        await student_enrollment_model_js_1.StudentEnrollment.create({
            studentId: student._id,
            courseId: params.courseId,
            batchId: params.batchId || undefined,
            enrolledAt: student.joiningDate,
            status: "active",
        });
    }
    await student_invitation_model_js_1.StudentInvitation.create({
        studentId: student._id,
        userId: user._id,
        email: cleanEmail,
        tokenHash,
        expiresAt,
        sentBy: params.actorUserId,
        status: "pending",
    });
    const [courseDoc, batchDoc] = await Promise.all([
        params.courseId ? student_course_model_js_1.StudentCourse.findById(params.courseId).select("title").lean() : null,
        params.batchId ? student_batch_model_js_1.StudentBatch.findById(params.batchId).select("name").lean() : null,
    ]);
    const baseUrl = getClientBaseUrl();
    await (0, student_email_service_js_1.sendStudentInvitationEmail)({
        email: cleanEmail,
        name: student.name,
        studentId: student.studentId,
        courseName: courseDoc?.title,
        batchName: batchDoc?.name,
        portalLoginUrl: `${baseUrl}/login`,
        activationUrl: `${baseUrl}/activate?token=${rawToken}`,
    });
    await student_portal_service_js_1.StudentPortalService.logAudit({
        actorUserId: params.actorUserId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        studentId: student._id,
        action: "STUDENT_CREATED",
        entityType: "Student",
        entityId: student._id.toString(),
        details: { studentId: student.studentId, email: cleanEmail },
        ipAddress: params.ipAddress,
    });
    if (Array.isArray(params.feePhases) && params.feePhases.length > 0) {
        await student_fee_service_js_1.StudentFeeService.createInitialFeePlan({
            studentId: student._id,
            phases: params.feePhases,
            notes: params.feeNotes,
            actor: {
                userId: params.actorUserId,
                name: params.actorName,
                role: params.actorRole,
                ipAddress: params.ipAddress,
            },
        });
    }
    return student;
}
exports.listStudents = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { search, courseId, batchId, mentorId, status, page = "1", limit = "50" } = req.query;
    const filter = {};
    if (!isAdminOrSuperAdmin(req)) {
        const scopedIds = await getScopedStudentIds(req);
        filter._id = { $in: scopedIds || [] };
    }
    if (courseId && courseId !== "all")
        filter.courseId = courseId;
    if (batchId && batchId !== "all")
        filter.batchId = batchId;
    if (mentorId && mentorId !== "all")
        filter.mentorId = mentorId;
    if (status && status !== "all")
        filter.status = status;
    if (search) {
        filter.$or = [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
            { studentId: { $regex: search, $options: "i" } },
        ];
    }
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
    const [students, total] = await Promise.all([
        student_model_js_1.Student.find(filter)
            .populate("courseId", "code title")
            .populate("batchId", "code name")
            .populate("mentorId", "name email")
            .sort({ createdAt: -1 })
            .skip((pageNum - 1) * limitNum)
            .limit(limitNum)
            .lean(),
        student_model_js_1.Student.countDocuments(filter),
    ]);
    const studentIds = students.map((s) => s._id);
    const feePlans = studentIds.length
        ? await student_fee_plan_model_js_1.StudentFeePlan.find({ studentId: { $in: studentIds } })
            .select("studentId totalAmountInr paidAmountInr pendingAmountInr status phases")
            .lean()
        : [];
    const feeMap = new Map(feePlans.map((fp) => [String(fp.studentId), fp]));
    const enrichedStudents = students.map((s) => ({
        ...s,
        feePlan: feeMap.get(String(s._id)) || null,
    }));
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { students: enrichedStudents, pagination: { total, page: pageNum, limit: limitNum } }, "Students retrieved"));
});
exports.createStudent = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { name, email } = req.body;
    if (!name || !email) {
        throw new api_error_js_1.ApiError(400, "Student name and email are required.");
    }
    const student = await provisionStudentAccount({
        ...req.body,
        actorUserId: req.user.userId,
        actorName: req.user.name,
        actorRole: req.user.role,
        ipAddress: req.ip,
    });
    return res.status(201).json(new api_response_js_1.ApiResponse(201, student, "Student created and invitation sent"));
});
exports.bulkCreateStudents = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { students, courseId, batchId, mentorId, joiningDate } = req.body;
    if (!Array.isArray(students) || students.length === 0) {
        throw new api_error_js_1.ApiError(400, "Provide a non-empty array of students.");
    }
    if (students.length > 100) {
        throw new api_error_js_1.ApiError(400, "Maximum 100 students can be imported per batch.");
    }
    const created = [];
    const failed = [];
    for (const row of students) {
        try {
            if (!row.name || !row.email) {
                failed.push({ email: row.email || "unknown", reason: "Missing name or email" });
                continue;
            }
            const st = await provisionStudentAccount({
                name: row.name,
                email: row.email,
                phone: row.phone,
                courseId: row.courseId || courseId,
                batchId: row.batchId || batchId,
                mentorId: row.mentorId || mentorId,
                joiningDate: row.joiningDate || joiningDate,
                actorUserId: req.user.userId,
                actorName: req.user.name || "Admin",
                actorRole: req.user.role,
                ipAddress: req.ip,
            });
            created.push(st);
        }
        catch (err) {
            failed.push({ email: row.email || "unknown", reason: err?.message || "Failed" });
        }
    }
    return res.status(201).json(new api_response_js_1.ApiResponse(201, { createdCount: created.length, failedCount: failed.length, created, failed }, `Imported ${created.length} students (${failed.length} skipped)`));
});
exports.getStudentDetailById = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    await student_portal_service_js_1.StudentPortalService.syncOverdueTasks(student._id);
    const [populatedStudent, progress, assignments, attendanceRecords, tickets, auditLogs, invitations, feePlan, feePayments, feeAuditLogs,] = await Promise.all([
        student_model_js_1.Student.findById(student._id)
            .populate("courseId", "code title durationWeeks milestones")
            .populate("batchId", "code name startDate endDate timezone")
            .populate("mentorId", "name email avatar")
            .lean(),
        student_portal_service_js_1.StudentPortalService.computeStudentProgress(student._id),
        task_assignment_model_js_1.TaskAssignment.find({ studentId: student._id })
            .populate("taskId", "title deadline maxMarks priority")
            .sort({ dueDate: -1 })
            .lean(),
        attendance_record_model_js_1.AttendanceRecord.find({ studentId: student._id })
            .populate("sessionId", "title date")
            .sort({ date: -1 })
            .limit(60)
            .lean(),
        student_support_ticket_model_js_1.StudentSupportTicket.find({ studentId: student._id }).sort({ createdAt: -1 }).lean(),
        student_audit_log_model_js_1.StudentAuditLog.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(30).lean(),
        student_invitation_model_js_1.StudentInvitation.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(5).lean(),
        student_fee_plan_model_js_1.StudentFeePlan.findOne({ studentId: student._id }).lean(),
        student_fee_payment_model_js_1.StudentFeePayment.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(50).lean(),
        student_fee_audit_log_model_js_1.StudentFeeAuditLog.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(100).lean(),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        student: populatedStudent,
        progress,
        assignments,
        attendanceRecords,
        tickets,
        auditLogs,
        invitations,
        feePlan: feePlan || null,
        feePayments,
        feeAuditLogs,
    }, "Student detail retrieved"));
});
exports.updateStudent = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    const { name, phone, courseId, batchId, mentorId, joiningDate, completionDate, timezone } = req.body;
    if (name !== undefined)
        student.name = String(name).trim();
    if (phone !== undefined)
        student.phone = String(phone).trim();
    if (courseId !== undefined)
        student.courseId = courseId || undefined;
    if (batchId !== undefined)
        student.batchId = batchId || undefined;
    if (mentorId !== undefined)
        student.mentorId = mentorId || undefined;
    if (joiningDate !== undefined)
        student.joiningDate = new Date(joiningDate);
    if (completionDate !== undefined)
        student.completionDate = completionDate ? new Date(completionDate) : undefined;
    if (timezone !== undefined)
        student.timezone = timezone;
    await student.save();
    if (courseId) {
        await student_enrollment_model_js_1.StudentEnrollment.findOneAndUpdate({ studentId: student._id, courseId }, { $set: { batchId: student.batchId || undefined } }, { upsert: true });
    }
    await student_portal_service_js_1.StudentPortalService.logAudit({
        actorUserId: req.user.userId,
        actorName: req.user.name || "Admin",
        actorRole: req.user.role,
        studentId: student._id,
        action: "STUDENT_UPDATED",
        entityType: "Student",
        entityId: student._id.toString(),
        ipAddress: req.ip,
    });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, student, "Student updated"));
});
exports.updateStudentStatus = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    const { status, suspensionReason } = req.body;
    const allowed = ["active", "inactive", "suspended", "completed"];
    if (!allowed.includes(status)) {
        throw new api_error_js_1.ApiError(400, "Invalid student status.");
    }
    const previous = student.status;
    student.status = status;
    student.suspensionReason = status === "suspended" ? suspensionReason || "" : "";
    await student.save();
    if (student.userId) {
        const userStatus = status === "suspended"
            ? "suspended"
            : status === "inactive"
                ? "deactivated"
                : "active";
        await user_model_js_1.User.findByIdAndUpdate(student.userId, { $set: { status: userStatus } });
        if (userStatus !== "active") {
            await refresh_token_model_js_1.RefreshToken.updateMany({ userId: student.userId }, { $set: { isRevoked: true } });
        }
    }
    await student_portal_service_js_1.StudentPortalService.logAudit({
        actorUserId: req.user.userId,
        actorName: req.user.name || "Admin",
        actorRole: req.user.role,
        studentId: student._id,
        action: `STUDENT_STATUS_${status.toUpperCase()}`,
        entityType: "Student",
        entityId: student._id.toString(),
        details: { previous, newStatus: status, suspensionReason },
        ipAddress: req.ip,
    });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, student, `Student status updated to ${status}`));
});
exports.resendStudentInvitation = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    if (!student.userId)
        throw new api_error_js_1.ApiError(400, "Linked user account not found.");
    const rawToken = crypto_1.default.randomBytes(32).toString("hex");
    const tokenHash = crypto_1.default.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    await student_invitation_model_js_1.StudentInvitation.updateMany({ studentId: student._id, status: "pending" }, { $set: { status: "revoked" } });
    await student_invitation_model_js_1.StudentInvitation.create({
        studentId: student._id,
        userId: student.userId,
        email: student.email,
        tokenHash,
        expiresAt,
        sentBy: req.user.userId,
        status: "pending",
    });
    await user_model_js_1.User.findByIdAndUpdate(student.userId, {
        $set: { activationToken: tokenHash, activationExpires: expiresAt },
    });
    const [courseDoc, batchDoc] = await Promise.all([
        student.courseId ? student_course_model_js_1.StudentCourse.findById(student.courseId).select("title").lean() : null,
        student.batchId ? student_batch_model_js_1.StudentBatch.findById(student.batchId).select("name").lean() : null,
    ]);
    const baseUrl = getClientBaseUrl();
    await (0, student_email_service_js_1.sendStudentInvitationEmail)({
        email: student.email,
        name: student.name,
        studentId: student.studentId,
        courseName: courseDoc?.title,
        batchName: batchDoc?.name,
        portalLoginUrl: `${baseUrl}/login`,
        activationUrl: `${baseUrl}/activate?token=${rawToken}`,
    });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, null, "Invitation email resent"));
});
exports.resetStudentAccess = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    if (!student.userId)
        throw new api_error_js_1.ApiError(400, "Linked user account not found.");
    const { AuthService } = await import("../services/auth.service.js");
    await refresh_token_model_js_1.RefreshToken.updateMany({ userId: student.userId }, { $set: { isRevoked: true } });
    await AuthService.forgotPassword(student.email);
    await student_portal_service_js_1.StudentPortalService.logAudit({
        actorUserId: req.user.userId,
        actorName: req.user.name || "Admin",
        actorRole: req.user.role,
        studentId: student._id,
        action: "STUDENT_ACCESS_RESET",
        entityType: "Student",
        entityId: student._id.toString(),
        ipAddress: req.ip,
    });
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, null, "Active sessions revoked and password reset link sent."));
});
// ==================== TASKS MANAGEMENT ====================
exports.listAdminTasks = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const filter = { isArchived: false };
    if (!isAdminOrSuperAdmin(req)) {
        const mentorBatchIds = await getMentorBatchIds(req.user.userId);
        filter.$or = [
            { createdBy: req.user.userId },
            ...(mentorBatchIds.length > 0 ? [{ batchId: { $in: mentorBatchIds } }] : []),
        ];
    }
    if (req.query.batchId && req.query.batchId !== "all")
        filter.batchId = req.query.batchId;
    const tasks = await student_task_model_js_1.StudentTask.find(filter)
        .populate("courseId", "code title")
        .populate("batchId", "code name")
        .sort({ createdAt: -1 })
        .lean();
    const taskIds = tasks.map((t) => t._id);
    const assignments = await task_assignment_model_js_1.TaskAssignment.find({ taskId: { $in: taskIds } })
        .populate("studentId", "studentId name email")
        .lean();
    const enriched = tasks.map((t) => {
        const taskAssignments = assignments.filter((a) => a.taskId.toString() === t._id.toString());
        return {
            ...t,
            assignmentCount: taskAssignments.length,
            submittedCount: taskAssignments.filter((a) => ["Submitted", "Under Review", "Resubmitted", "Approved"].includes(a.status)).length,
            approvedCount: taskAssignments.filter((a) => a.status === "Approved").length,
            assignments: taskAssignments,
        };
    });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, enriched, "Tasks retrieved"));
});
exports.createAdminTask = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { title, description, instructions, courseId, batchId, assignedStudentIds, assignToWholeBatch, deadline, priority, maxMarks, evaluationCriteria, submissionRequirements, } = req.body;
    if (!title || !deadline) {
        throw new api_error_js_1.ApiError(400, "Task title and deadline are required.");
    }
    let parsedStudentIds = [];
    if (typeof assignedStudentIds === "string") {
        try {
            parsedStudentIds = JSON.parse(assignedStudentIds);
        }
        catch {
            parsedStudentIds = assignedStudentIds ? assignedStudentIds.split(",").map((s) => s.trim()) : [];
        }
    }
    else if (Array.isArray(assignedStudentIds)) {
        parsedStudentIds = assignedStudentIds;
    }
    const wholeBatch = assignToWholeBatch === true || assignToWholeBatch === "true";
    const files = req.files || [];
    const referenceDocuments = files.map((f) => (0, student_storage_helper_js_1.saveStudentPrivateFile)("tasks", `ref_${Date.now()}`, f, 15));
    const task = await student_task_model_js_1.StudentTask.create({
        title: String(title).trim(),
        description: description || "",
        instructions: instructions || "",
        courseId: courseId || undefined,
        batchId: batchId || undefined,
        assignedStudentIds: parsedStudentIds,
        assignToWholeBatch: wholeBatch,
        deadline: new Date(deadline),
        priority: priority || "medium",
        maxMarks: Number(maxMarks) || 100,
        evaluationCriteria: evaluationCriteria || "",
        submissionRequirements: submissionRequirements || "",
        referenceDocuments,
        createdBy: req.user.userId,
    });
    // Resolve target students
    let targetStudents = [];
    if (wholeBatch && batchId) {
        targetStudents = await student_model_js_1.Student.find({
            batchId,
            status: { $in: ["active", "pending_activation"] },
        }).select("_id userId name email");
    }
    else if (parsedStudentIds.length > 0) {
        targetStudents = await student_model_js_1.Student.find({
            _id: { $in: parsedStudentIds },
        }).select("_id userId name email");
    }
    const baseUrl = getClientBaseUrl();
    for (const st of targetStudents) {
        await task_assignment_model_js_1.TaskAssignment.findOneAndUpdate({ taskId: task._id, studentId: st._id }, {
            $setOnInsert: {
                taskId: task._id,
                studentId: st._id,
                status: "Assigned",
                dueDate: task.deadline,
            },
        }, { upsert: true, new: true });
        if (st.userId) {
            await student_portal_service_js_1.StudentPortalService.notifyStudent({
                studentId: st._id,
                userId: st.userId,
                title: "New Task Assigned",
                message: `You have a new task "${task.title}" due on ${new Date(task.deadline).toLocaleDateString()}.`,
                category: "task",
                referenceId: `task_assigned_${task._id.toString()}_${st._id.toString()}`,
                link: "/student/tasks",
                email: {
                    to: st.email,
                    studentName: st.name,
                    subject: `New Assignment: ${task.title}`,
                    ctaLabel: "View Task",
                    ctaUrl: `${baseUrl}/student/tasks`,
                },
            });
        }
    }
    return res.status(201).json(new api_response_js_1.ApiResponse(201, task, "Task created and assigned"));
});
exports.archiveAdminTask = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const task = await student_task_model_js_1.StudentTask.findByIdAndUpdate(req.params.id, { $set: { isArchived: true } }, { new: true });
    if (!task)
        throw new api_error_js_1.ApiError(404, "Task not found");
    return res.status(200).json(new api_response_js_1.ApiResponse(200, task, "Task archived"));
});
exports.getTaskAssignmentSubmissions = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const assignment = await task_assignment_model_js_1.TaskAssignment.findById(req.params.assignmentId)
        .populate("taskId")
        .populate("studentId", "studentId name email")
        .lean();
    if (!assignment)
        throw new api_error_js_1.ApiError(404, "Task assignment not found");
    await assertStudentAccess(req, assignment.studentId._id.toString());
    const [submissions, feedbacks] = await Promise.all([
        task_submission_model_js_1.TaskSubmission.find({ assignmentId: assignment._id }).sort({ version: -1 }).lean(),
        task_feedback_model_js_1.TaskFeedback.find({ assignmentId: assignment._id }).sort({ createdAt: -1 }).lean(),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { assignment, submissions, feedbacks }, "Submissions retrieved"));
});
exports.evaluateTaskAssignment = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const assignment = await task_assignment_model_js_1.TaskAssignment.findById(req.params.assignmentId).populate("taskId");
    if (!assignment)
        throw new api_error_js_1.ApiError(404, "Task assignment not found");
    const student = await assertStudentAccess(req, assignment.studentId.toString());
    const task = assignment.taskId;
    const { action, marks, remarks, improvementSuggestions } = req.body;
    if (!["Under Review", "Revision Required", "Approved"].includes(action)) {
        throw new api_error_js_1.ApiError(400, "Action must be Under Review, Revision Required, or Approved.");
    }
    if (!remarks) {
        throw new api_error_js_1.ApiError(400, "Evaluation remarks/feedback are required.");
    }
    assignment.status = action;
    if (marks !== undefined && marks !== "") {
        assignment.latestMarks = Math.min(Number(marks), task?.maxMarks || 100);
    }
    assignment.latestFeedback = remarks;
    assignment.evaluatedBy = req.user.userId;
    assignment.evaluatedAt = new Date();
    if (action === "Approved") {
        assignment.approvedAt = new Date();
    }
    await assignment.save();
    const feedbackAction = action === "Approved"
        ? "approved"
        : action === "Revision Required"
            ? "revision_requested"
            : "reviewed";
    const feedback = await task_feedback_model_js_1.TaskFeedback.create({
        assignmentId: assignment._id,
        submissionId: assignment.currentSubmissionId,
        taskId: task._id,
        studentId: student._id,
        reviewerId: req.user.userId,
        reviewerName: req.user.name,
        marks: assignment.latestMarks,
        maxMarks: task?.maxMarks || 100,
        remarks,
        improvementSuggestions: improvementSuggestions || "",
        action: feedbackAction,
    });
    if (student.userId) {
        const notifCategory = action === "Approved"
            ? "approval"
            : action === "Revision Required"
                ? "revision"
                : "feedback";
        await student_portal_service_js_1.StudentPortalService.notifyStudent({
            studentId: student._id,
            userId: student.userId,
            title: action === "Approved"
                ? "Task Approved"
                : action === "Revision Required"
                    ? "Revision Requested"
                    : "Task Feedback Received",
            message: `"${task?.title || "Task"}" — ${remarks}`,
            category: notifCategory,
            referenceId: `eval_${feedback._id.toString()}`,
            link: "/student/tasks",
        });
    }
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { assignment, feedback }, "Evaluation saved"));
});
exports.downloadAdminTaskFile = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { assignmentId, fileId } = req.params;
    const assignment = await task_assignment_model_js_1.TaskAssignment.findById(assignmentId).lean();
    if (!assignment)
        throw new api_error_js_1.ApiError(404, "Assignment not found");
    await assertStudentAccess(req, assignment.studentId.toString());
    const submissions = await task_submission_model_js_1.TaskSubmission.find({ assignmentId }).lean();
    let fileMeta = null;
    for (const s of submissions) {
        const found = (s.files || []).find((f) => f.fileId === fileId);
        if (found) {
            fileMeta = found;
            break;
        }
    }
    if (!fileMeta)
        throw new api_error_js_1.ApiError(404, "File not found");
    const fullPath = (0, student_storage_helper_js_1.resolveStudentPrivateFilePath)(fileMeta.relativePath);
    res.setHeader("Content-Disposition", `attachment; filename="${fileMeta.originalName}"`);
    res.setHeader("Content-Type", fileMeta.mimeType || "application/octet-stream");
    return fs_1.default.createReadStream(fullPath).pipe(res);
});
// ==================== ATTENDANCE MANAGEMENT ====================
exports.markBatchAttendance = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { batchId, date, title = "Regular Session", records, checkInCode } = req.body;
    if (!batchId || !date || !Array.isArray(records)) {
        throw new api_error_js_1.ApiError(400, "Batch ID, date, and attendance records array are required.");
    }
    const batch = await student_batch_model_js_1.StudentBatch.findById(batchId);
    if (!batch)
        throw new api_error_js_1.ApiError(404, "Batch not found");
    if (!isAdminOrSuperAdmin(req) && batch.mentorId?.toString() !== req.user.userId) {
        throw new api_error_js_1.ApiError(403, "You are not assigned as mentor for this batch.");
    }
    let checkInCodeHash;
    let checkInCodeExpiresAt;
    if (checkInCode) {
        checkInCodeHash = crypto_1.default.createHash("sha256").update(String(checkInCode).trim()).digest("hex");
        checkInCodeExpiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000);
    }
    const session = await attendance_session_model_js_1.AttendanceSession.findOneAndUpdate({ batchId, date, title }, {
        $setOnInsert: {
            batchId,
            courseId: batch.courseId,
            date,
            sessionDate: new Date(date),
            title,
            createdBy: req.user.userId,
        },
        ...(checkInCodeHash ? { $set: { checkInCodeHash, checkInCodeExpiresAt } } : {}),
    }, { upsert: true, new: true });
    const savedRecords = [];
    for (const row of records) {
        if (!row.studentId || !["Present", "Absent", "Late", "Excused"].includes(row.status)) {
            continue;
        }
        const existing = await attendance_record_model_js_1.AttendanceRecord.findOne({
            sessionId: session._id,
            studentId: row.studentId,
        });
        if (existing) {
            if (existing.status !== row.status || existing.remarks !== (row.remarks || "")) {
                const prevStatus = existing.status;
                existing.status = row.status;
                existing.remarks = row.remarks || "";
                existing.markedBy = req.user.userId;
                existing.markedAt = new Date();
                existing.history.push({
                    previousStatus: prevStatus,
                    newStatus: row.status,
                    reason: row.reason || "Updated by instructor",
                    changedBy: req.user.userId,
                    changedByName: req.user.name || "Instructor",
                    changedAt: new Date(),
                });
                await existing.save();
            }
            savedRecords.push(existing);
        }
        else {
            const rec = await attendance_record_model_js_1.AttendanceRecord.create({
                sessionId: session._id,
                studentId: row.studentId,
                batchId,
                date,
                status: row.status,
                remarks: row.remarks || "",
                markedBy: req.user.userId,
                markedAt: new Date(),
                checkedInViaCode: false,
                history: [
                    {
                        newStatus: row.status,
                        reason: "Initial attendance mark",
                        changedBy: req.user.userId,
                        changedByName: req.user.name || "Instructor",
                        changedAt: new Date(),
                    },
                ],
            });
            savedRecords.push(rec);
        }
    }
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, { session, records: savedRecords }, "Attendance saved"));
});
exports.listAttendanceRecords = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { batchId, date, studentId } = req.query;
    const filter = {};
    if (!isAdminOrSuperAdmin(req)) {
        const scopedIds = await getScopedStudentIds(req);
        filter.studentId = { $in: scopedIds || [] };
    }
    if (batchId && batchId !== "all")
        filter.batchId = batchId;
    if (date)
        filter.date = date;
    if (studentId)
        filter.studentId = studentId;
    const records = await attendance_record_model_js_1.AttendanceRecord.find(filter)
        .populate("studentId", "studentId name email")
        .populate("batchId", "code name")
        .populate("sessionId", "title date")
        .sort({ date: -1 })
        .limit(500)
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, records, "Attendance records retrieved"));
});
exports.listAttendanceCorrectionRequests = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const filter = {};
    if (!isAdminOrSuperAdmin(req)) {
        const scopedIds = await getScopedStudentIds(req);
        filter.studentId = { $in: scopedIds || [] };
    }
    const requests = await attendance_correction_request_model_js_1.AttendanceCorrectionRequest.find(filter)
        .populate("studentId", "studentId name email")
        .sort({ createdAt: -1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, requests, "Correction requests retrieved"));
});
exports.reviewAttendanceCorrectionRequest = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { status, reviewNote } = req.body;
    if (!["approved", "rejected"].includes(status)) {
        throw new api_error_js_1.ApiError(400, "Status must be approved or rejected.");
    }
    const reqDoc = await attendance_correction_request_model_js_1.AttendanceCorrectionRequest.findById(req.params.id);
    if (!reqDoc)
        throw new api_error_js_1.ApiError(404, "Correction request not found");
    const student = await assertStudentAccess(req, reqDoc.studentId.toString());
    reqDoc.status = status;
    reqDoc.reviewNote = reviewNote || "";
    reqDoc.reviewedBy = req.user.userId;
    reqDoc.reviewedAt = new Date();
    await reqDoc.save();
    if (status === "approved" && reqDoc.attendanceRecordId) {
        const record = await attendance_record_model_js_1.AttendanceRecord.findById(reqDoc.attendanceRecordId);
        if (record) {
            const prev = record.status;
            record.status = reqDoc.requestedStatus;
            record.history.push({
                previousStatus: prev,
                newStatus: reqDoc.requestedStatus,
                reason: `Correction request approved: ${reqDoc.reason}`,
                changedBy: req.user.userId,
                changedByName: req.user.name || "Instructor",
                changedAt: new Date(),
            });
            await record.save();
        }
    }
    if (student.userId) {
        await student_portal_service_js_1.StudentPortalService.notifyStudent({
            studentId: student._id,
            userId: student.userId,
            title: `Attendance Correction ${status === "approved" ? "Approved" : "Rejected"}`,
            message: `Your correction request for ${reqDoc.date} was ${status}. ${reviewNote || ""}`,
            category: "attendance",
            referenceId: `att_corr_${reqDoc._id.toString()}_${status}`,
            link: "/student/attendance",
        });
    }
    return res.status(200).json(new api_response_js_1.ApiResponse(200, reqDoc, `Correction request ${status}`));
});
// ==================== MEETINGS MANAGEMENT ====================
exports.listAdminMeetings = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const filter = {};
    if (!isAdminOrSuperAdmin(req)) {
        const mentorBatchIds = await getMentorBatchIds(req.user.userId);
        filter.$or = [
            { hostId: req.user.userId },
            ...(mentorBatchIds.length > 0 ? [{ batchId: { $in: mentorBatchIds } }] : []),
        ];
    }
    const meetings = await online_meeting_model_js_1.OnlineMeeting.find(filter)
        .populate("courseId", "code title")
        .populate("batchId", "code name")
        .sort({ startTime: -1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, meetings, "Meetings retrieved"));
});
exports.createAdminMeeting = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { title, description, agenda, platform, meetingUrl, startTime, endTime, timezone, courseId, batchId, assignedStudentIds, } = req.body;
    if (!title || !meetingUrl || !startTime || !endTime) {
        throw new api_error_js_1.ApiError(400, "Title, meeting URL, start time, and end time are required.");
    }
    const meeting = await online_meeting_model_js_1.OnlineMeeting.create({
        title: String(title).trim(),
        description: description || "",
        agenda: agenda || "",
        platform: platform || "Google Meet",
        meetingUrl: String(meetingUrl).trim(),
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        timezone: timezone || "Asia/Kolkata",
        courseId: courseId || undefined,
        batchId: batchId || undefined,
        assignedStudentIds: Array.isArray(assignedStudentIds) ? assignedStudentIds : [],
        hostId: req.user.userId,
        hostName: req.user.name,
        status: "scheduled",
    });
    // Notify participants
    const studentFilter = { status: "active" };
    if (batchId)
        studentFilter.batchId = batchId;
    else if (Array.isArray(assignedStudentIds) && assignedStudentIds.length > 0) {
        studentFilter._id = { $in: assignedStudentIds };
    }
    else if (courseId) {
        studentFilter.courseId = courseId;
    }
    else {
        studentFilter._id = null;
    }
    const participants = await student_model_js_1.Student.find(studentFilter).select("_id userId name email").lean();
    for (const st of participants) {
        if (st.userId) {
            await student_portal_service_js_1.StudentPortalService.notifyStudent({
                studentId: st._id,
                userId: st.userId,
                title: "Meeting Scheduled",
                message: `"${meeting.title}" on ${meeting.platform} at ${new Date(meeting.startTime).toLocaleString()}.`,
                category: "meeting",
                referenceId: `mtg_sched_${meeting._id.toString()}_${st._id.toString()}`,
                link: "/student/meetings",
            });
        }
    }
    return res.status(201).json(new api_response_js_1.ApiResponse(201, meeting, "Meeting scheduled"));
});
exports.updateAdminMeeting = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const meeting = await online_meeting_model_js_1.OnlineMeeting.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
    if (!meeting)
        throw new api_error_js_1.ApiError(404, "Meeting not found");
    return res.status(200).json(new api_response_js_1.ApiResponse(200, meeting, "Meeting updated"));
});
// ==================== LEARNING RESOURCES ====================
exports.listAdminResources = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const resources = await learning_resource_model_js_1.LearningResource.find()
        .populate("courseId", "code title")
        .populate("batchId", "code name")
        .sort({ createdAt: -1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, resources, "Resources retrieved"));
});
exports.createAdminResource = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { title, description, type, courseId, batchId, externalUrl, accessScope } = req.body;
    if (!title || !type)
        throw new api_error_js_1.ApiError(400, "Title and resource type are required.");
    let fileMeta = undefined;
    if (req.file) {
        fileMeta = (0, student_storage_helper_js_1.saveStudentPrivateFile)("resources", courseId || "general", req.file, 20);
    }
    const resource = await learning_resource_model_js_1.LearningResource.create({
        title: String(title).trim(),
        description: description || "",
        type,
        courseId: courseId || undefined,
        batchId: batchId || undefined,
        externalUrl: externalUrl || "",
        file: fileMeta,
        accessScope: accessScope || (batchId ? "batch" : courseId ? "course" : "all_students"),
        isPublished: true,
        uploadedBy: req.user.userId,
    });
    return res.status(201).json(new api_response_js_1.ApiResponse(201, resource, "Learning resource uploaded"));
});
exports.deleteAdminResource = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const resource = await learning_resource_model_js_1.LearningResource.findByIdAndDelete(req.params.id);
    if (!resource)
        throw new api_error_js_1.ApiError(404, "Resource not found");
    return res.status(200).json(new api_response_js_1.ApiResponse(200, null, "Resource deleted"));
});
// ==================== ANNOUNCEMENTS & PROGRESS ====================
exports.listAnnouncements = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const announcements = await student_announcement_model_js_1.StudentAnnouncement.find()
        .populate("batchId", "code name")
        .sort({ isPinned: -1, createdAt: -1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, announcements, "Announcements retrieved"));
});
exports.publishAnnouncement = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { title, content, priority, targetScope, batchId, targetStudentIds, isPinned, sendEmail } = req.body;
    if (!title || !content) {
        throw new api_error_js_1.ApiError(400, "Title and content are required.");
    }
    const announcement = await student_announcement_model_js_1.StudentAnnouncement.create({
        title: String(title).trim(),
        content: String(content).trim(),
        priority: priority || "normal",
        targetScope: targetScope || "all_active",
        batchId: batchId || undefined,
        targetStudentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
        publishedBy: req.user.userId,
        publishedByName: req.user.name,
        isPinned: Boolean(isPinned),
        sendEmail: Boolean(sendEmail),
    });
    const studentFilter = { status: "active" };
    if (announcement.targetScope === "batch" && batchId) {
        studentFilter.batchId = batchId;
    }
    else if ((announcement.targetScope === "selected_students" || announcement.targetScope === "individual") &&
        announcement.targetStudentIds.length > 0) {
        studentFilter._id = { $in: announcement.targetStudentIds };
    }
    const targets = await student_model_js_1.Student.find(studentFilter).select("_id userId name email").lean();
    for (const st of targets) {
        if (st.userId) {
            await student_portal_service_js_1.StudentPortalService.notifyStudent({
                studentId: st._id,
                userId: st.userId,
                title: `Announcement: ${announcement.title}`,
                message: announcement.content.slice(0, 180),
                category: "announcement",
                referenceId: `ann_${announcement._id.toString()}_${st._id.toString()}`,
                link: "/student/announcements",
                ...(sendEmail
                    ? {
                        email: {
                            to: st.email,
                            studentName: st.name,
                            subject: `Announcement: ${announcement.title}`,
                        },
                    }
                    : {}),
            });
        }
    }
    return res.status(201).json(new api_response_js_1.ApiResponse(201, announcement, "Announcement published"));
});
exports.evaluateStudentProgress = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    const { performanceRemarks, improvementSuggestions, rating, completedMilestones } = req.body;
    if (Array.isArray(completedMilestones) && student.courseId) {
        await student_enrollment_model_js_1.StudentEnrollment.findOneAndUpdate({ studentId: student._id, courseId: student.courseId }, { $set: { completedMilestones } }, { upsert: true });
    }
    const computed = await student_portal_service_js_1.StudentPortalService.computeStudentProgress(student._id);
    const progressPercent = computed?.overallProgressPercent ?? 0;
    const progressDoc = await student_progress_model_js_1.StudentProgress.findOneAndUpdate({ studentId: student._id }, {
        $set: {
            courseId: student.courseId,
            overallProgressPercent: progressPercent,
            performanceRemarks: performanceRemarks || "",
            improvementSuggestions: improvementSuggestions || "",
            rating: rating ? Number(rating) : undefined,
            evaluatedBy: req.user.userId,
        },
        $push: {
            history: {
                progressPercent,
                remarks: performanceRemarks || "",
                improvementSuggestions: improvementSuggestions || "",
                rating: rating ? Number(rating) : undefined,
                evaluatedBy: req.user.userId,
                evaluatedByName: req.user.name,
                evaluatedAt: new Date(),
            },
        },
    }, { upsert: true, new: true });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, progressDoc, "Student evaluation saved"));
});
// ==================== SUPPORT TICKETS ====================
exports.listAdminSupportTickets = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const filter = {};
    if (!isAdminOrSuperAdmin(req)) {
        const scopedIds = await getScopedStudentIds(req);
        filter.studentId = { $in: scopedIds || [] };
    }
    const tickets = await student_support_ticket_model_js_1.StudentSupportTicket.find(filter)
        .populate("studentId", "studentId name email")
        .sort({ lastReplyAt: -1, createdAt: -1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, tickets, "Support tickets retrieved"));
});
exports.getAdminTicketDetail = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const ticket = await student_support_ticket_model_js_1.StudentSupportTicket.findById(req.params.ticketId)
        .populate("studentId", "studentId name email")
        .lean();
    if (!ticket)
        throw new api_error_js_1.ApiError(404, "Ticket not found");
    await assertStudentAccess(req, ticket.studentId._id.toString());
    const messages = await student_ticket_message_model_js_1.StudentTicketMessage.find({ ticketId: ticket._id })
        .sort({ createdAt: 1 })
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { ticket, messages }, "Ticket detail retrieved"));
});
exports.replyAdminSupportTicket = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const ticket = await student_support_ticket_model_js_1.StudentSupportTicket.findById(req.params.ticketId);
    if (!ticket)
        throw new api_error_js_1.ApiError(404, "Ticket not found");
    const student = await assertStudentAccess(req, ticket.studentId.toString());
    const { message, status } = req.body;
    if (!message)
        throw new api_error_js_1.ApiError(400, "Reply message is required.");
    const msg = await student_ticket_message_model_js_1.StudentTicketMessage.create({
        ticketId: ticket._id,
        senderUserId: req.user.userId,
        senderName: req.user.name,
        senderRole: req.user.role,
        message: String(message).trim(),
    });
    ticket.status = status || "Waiting for Student";
    ticket.lastReplyAt = new Date();
    await ticket.save();
    if (student.userId) {
        await student_portal_service_js_1.StudentPortalService.notifyStudent({
            studentId: student._id,
            userId: student.userId,
            title: `Support Ticket Reply (${ticket.ticketNumber})`,
            message: String(message).slice(0, 160),
            category: "support",
            referenceId: `tkt_reply_${msg._id.toString()}`,
            link: "/student/support",
        });
    }
    return res.status(201).json(new api_response_js_1.ApiResponse(201, msg, "Reply sent"));
});
// ==================== SUPER ADMIN SETTINGS & AUDIT LOGS ====================
exports.getStudentPortalSettings = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const settings = await student_portal_service_js_1.StudentPortalService.getSettings();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, settings, "Settings retrieved"));
});
exports.updateStudentPortalSettings = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const settings = await student_portal_service_js_1.StudentPortalService.getSettings();
    const allowed = [
        "timezone",
        "maxUploadSizeMb",
        "allowedSubmissionExtensions",
        "autoOverdueEnabled",
        "meetingReminderMinutes",
        "attendanceThresholdPercent",
        "allowStudentCorrectionRequests",
        "enableEmailNotifications",
    ];
    for (const key of allowed) {
        if (req.body[key] !== undefined) {
            settings[key] = req.body[key];
        }
    }
    settings.updatedBy = req.user.userId;
    await settings.save();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, settings, "Portal settings updated"));
});
exports.getStudentAuditLogs = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const logs = await student_audit_log_model_js_1.StudentAuditLog.find()
        .sort({ createdAt: -1 })
        .limit(200)
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, logs, "Audit logs retrieved"));
});
