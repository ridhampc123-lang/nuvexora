import { Response } from "express";
import crypto from "crypto";
import fs from "fs";
import { AuthenticatedRequest } from "../types/index.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { User } from "../models/user.model.js";
import { RefreshToken } from "../models/refresh-token.model.js";
import { Student } from "../models/student.model.js";
import { StudentInvitation } from "../models/student-invitation.model.js";
import { StudentCourse } from "../models/student-course.model.js";
import { StudentBatch } from "../models/student-batch.model.js";
import { StudentEnrollment } from "../models/student-enrollment.model.js";
import { StudentTask } from "../models/student-task.model.js";
import { TaskAssignment } from "../models/task-assignment.model.js";
import { TaskSubmission } from "../models/task-submission.model.js";
import { TaskFeedback } from "../models/task-feedback.model.js";
import { AttendanceSession } from "../models/attendance-session.model.js";
import { AttendanceRecord } from "../models/attendance-record.model.js";
import { AttendanceCorrectionRequest } from "../models/attendance-correction-request.model.js";
import { OnlineMeeting } from "../models/online-meeting.model.js";
import { LearningResource } from "../models/learning-resource.model.js";
import { StudentAnnouncement } from "../models/student-announcement.model.js";
import { StudentSupportTicket } from "../models/student-support-ticket.model.js";
import { StudentTicketMessage } from "../models/student-ticket-message.model.js";
import { StudentProgress } from "../models/student-progress.model.js";
import { StudentAuditLog } from "../models/student-audit-log.model.js";
import { StudentFeePlan } from "../models/student-fee-plan.model.js";
import { StudentFeePayment } from "../models/student-fee-payment.model.js";
import { StudentFeeAuditLog } from "../models/student-fee-audit-log.model.js";
import { StudentFeeService, type FeePhaseInput } from "../services/student-fee.service.js";
import { StudentPortalService } from "../services/student-portal.service.js";
import { sendStudentInvitationEmail } from "../services/student-email.service.js";
import {
  resolveStudentPrivateFilePath,
  saveStudentPrivateFile,
} from "../helpers/student-storage.helper.js";

function isAdminOrSuperAdmin(req: AuthenticatedRequest): boolean {
  const role = req.user?.role;
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

function getClientBaseUrl(): string {
  return (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/$/, "");
}

async function getMentorBatchIds(userId: string) {
  const batches = await StudentBatch.find({ mentorId: userId }).select("_id").lean();
  return batches.map((b) => b._id);
}

async function getScopedStudentIds(req: AuthenticatedRequest): Promise<any[] | null> {
  if (isAdminOrSuperAdmin(req)) return null; // Unrestricted
  const mentorBatchIds = await getMentorBatchIds(req.user!.userId);
  const students = await Student.find({
    $or: [
      { mentorId: req.user!.userId },
      ...(mentorBatchIds.length > 0 ? [{ batchId: { $in: mentorBatchIds } }] : []),
    ],
  })
    .select("_id")
    .lean();
  return students.map((s) => s._id);
}

async function assertStudentAccess(req: AuthenticatedRequest, studentId: string) {
  const student = await Student.findById(studentId);
  if (!student) throw new ApiError(404, "Student not found");
  if (isAdminOrSuperAdmin(req)) return student;

  const isDirectMentor = student.mentorId?.toString() === req.user!.userId;
  let isBatchMentor = false;
  if (student.batchId) {
    const batch = await StudentBatch.findById(student.batchId).select("mentorId").lean();
    isBatchMentor = batch?.mentorId?.toString() === req.user!.userId;
  }
  if (!isDirectMentor && !isBatchMentor) {
    throw new ApiError(403, "Access denied. You are not assigned as mentor for this student.");
  }
  return student;
}

// ==================== DASHBOARD & MENTORS ====================

export const getAdminStudentDashboard = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    await StudentPortalService.syncOverdueTasks();
    const scopedStudentIds = await getScopedStudentIds(req);
    const studentFilter: any = scopedStudentIds ? { _id: { $in: scopedStudentIds } } : {};
    const taskFilter: any = scopedStudentIds ? { studentId: { $in: scopedStudentIds } } : {};

    const [
      totalStudents,
      activeStudents,
      inactiveStudents,
      suspendedStudents,
      pendingActivationStudents,
      totalBatches,
      pendingTasks,
      submittedTasks,
      overdueTasks,
      attendanceRecords,
      upcomingMeetings,
      openTickets,
      feePlans,
      feePayments,
    ] = await Promise.all([
      Student.countDocuments(studentFilter),
      Student.countDocuments({ ...studentFilter, status: "active" }),
      Student.countDocuments({ ...studentFilter, status: "inactive" }),
      Student.countDocuments({ ...studentFilter, status: "suspended" }),
      Student.countDocuments({ ...studentFilter, status: "pending_activation" }),
      isAdminOrSuperAdmin(req)
        ? StudentBatch.countDocuments({ status: { $ne: "archived" } })
        : StudentBatch.countDocuments({ mentorId: req.user!.userId, status: { $ne: "archived" } }),
      TaskAssignment.countDocuments({
        ...taskFilter,
        status: { $in: ["Assigned", "In Progress", "Revision Required"] },
      }),
      TaskAssignment.countDocuments({
        ...taskFilter,
        status: { $in: ["Submitted", "Under Review", "Resubmitted"] },
      }),
      TaskAssignment.countDocuments({ ...taskFilter, status: "Overdue" }),
      AttendanceRecord.find(taskFilter).select("status").lean(),
      OnlineMeeting.countDocuments({
        status: { $in: ["scheduled", "rescheduled"] },
        endTime: { $gte: new Date() },
        ...(isAdminOrSuperAdmin(req) ? {} : { hostId: req.user!.userId }),
      }),
      StudentSupportTicket.countDocuments({
        ...taskFilter,
        status: { $in: ["Open", "In Progress", "Waiting for Student"] },
      }),
      StudentFeePlan.find().select("totalAmountInr paidAmountInr pendingAmountInr").lean(),
      StudentFeePayment.find()
        .select("studentName studentCode phaseTitle amountInr status paymentSource createdAt")
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);

    const presentOrLate = attendanceRecords.filter(
      (r) => r.status === "Present" || r.status === "Late"
    ).length;
    const averageAttendance =
      attendanceRecords.length > 0
        ? Math.round((presentOrLate / attendanceRecords.length) * 100)
        : 0;

    const totalAssignedFeeInr = feePlans.reduce((s, p: any) => s + (p.totalAmountInr || 0), 0);
    const totalEarningsInr = feePlans.reduce((s, p: any) => s + (p.paidAmountInr || 0), 0);
    const pendingDuesInr = feePlans.reduce((s, p: any) => s + (p.pendingAmountInr || 0), 0);

    const [successfulPaymentsCount, failedPaymentsCount, pendingPaymentsCount, failedPaymentsAgg] =
      await Promise.all([
        StudentFeePayment.countDocuments({ status: "captured" }),
        StudentFeePayment.countDocuments({ status: "failed" }),
        StudentFeePayment.countDocuments({ status: { $in: ["created", "pending", "authorized"] } }),
        StudentFeePayment.aggregate([
          { $match: { status: "failed" } },
          { $group: { _id: null, total: { $sum: "$amountInr" } } },
        ]),
      ]);
    const failedPaymentsInr = failedPaymentsAgg?.[0]?.total || 0;

    return res.status(200).json(
      new ApiResponse(
        200,
        {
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
        },
        "Student dashboard metrics retrieved"
      )
    );
  }
);

export const listAvailableMentors = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const mentors = await User.find({
      role: { $in: ["MENTOR", "ADMIN", "SUPER_ADMIN", "MANAGER", "DEVELOPER", "DESIGNER", "QA_ENGINEER", "EMPLOYEE"] },
      status: "active",
    })
      .select("_id name email role avatar")
      .sort({ name: 1 })
      .lean();
    return res.status(200).json(new ApiResponse(200, mentors, "Mentors retrieved"));
  }
);

// ==================== COURSES & BATCHES ====================

export const listCourses = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const courses = await StudentCourse.find().sort({ createdAt: -1 }).lean();
  return res.status(200).json(new ApiResponse(200, courses, "Courses retrieved"));
});

export const createCourse = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { code, title, description, durationWeeks, milestones } = req.body;
  if (!code || !title) throw new ApiError(400, "Course code and title are required.");

  const exists = await StudentCourse.findOne({ code: String(code).toUpperCase().trim() });
  if (exists) throw new ApiError(409, "A course with this code already exists.");

  const course = await StudentCourse.create({
    code: String(code).toUpperCase().trim(),
    title: String(title).trim(),
    description: description || "",
    durationWeeks: Number(durationWeeks) || 12,
    milestones: Array.isArray(milestones) ? milestones : [],
    createdBy: req.user!.userId,
  });
  return res.status(201).json(new ApiResponse(201, course, "Course created"));
});

export const updateCourse = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const course = await StudentCourse.findByIdAndUpdate(
    req.params.id,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!course) throw new ApiError(404, "Course not found");
  return res.status(200).json(new ApiResponse(200, course, "Course updated"));
});

export const listBatches = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const filter: any = {};
  if (!isAdminOrSuperAdmin(req)) {
    filter.mentorId = req.user!.userId;
  }
  const batches = await StudentBatch.find(filter)
    .populate("courseId", "code title")
    .populate("mentorId", "name email")
    .sort({ createdAt: -1 })
    .lean();
  return res.status(200).json(new ApiResponse(200, batches, "Batches retrieved"));
});

export const createBatch = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { code, name, courseId, mentorId, startDate, endDate, timezone, scheduleDays, maxCapacity } =
    req.body;
  if (!code || !name || !courseId || !startDate) {
    throw new ApiError(400, "Code, name, course, and start date are required.");
  }

  const exists = await StudentBatch.findOne({ code: String(code).toUpperCase().trim() });
  if (exists) throw new ApiError(409, "A batch with this code already exists.");

  const batch = await StudentBatch.create({
    code: String(code).toUpperCase().trim(),
    name: String(name).trim(),
    courseId,
    mentorId: mentorId || undefined,
    startDate: new Date(startDate),
    endDate: endDate ? new Date(endDate) : undefined,
    timezone: timezone || "Asia/Kolkata",
    scheduleDays: Array.isArray(scheduleDays) ? scheduleDays : [],
    maxCapacity: Number(maxCapacity) || 50,
    createdBy: req.user!.userId,
  });

  return res.status(201).json(new ApiResponse(201, batch, "Batch created"));
});

export const updateBatch = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const batch = await StudentBatch.findByIdAndUpdate(
    req.params.id,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!batch) throw new ApiError(404, "Batch not found");
  return res.status(200).json(new ApiResponse(200, batch, "Batch updated"));
});

// ==================== STUDENTS CRUD & INVITATIONS ====================

async function provisionStudentAccount(params: {
  name: string;
  email: string;
  phone?: string;
  courseId?: string;
  batchId?: string;
  mentorId?: string;
  joiningDate?: string;
  completionDate?: string;
  timezone?: string;
  feePhases?: FeePhaseInput[];
  feeNotes?: string;
  actorUserId: string;
  actorName: string;
  actorRole: string;
  ipAddress?: string;
}) {
  const cleanEmail = params.email.toLowerCase().trim();
  const [existingUser, existingStudent] = await Promise.all([
    User.findOne({ email: cleanEmail }),
    Student.findOne({ email: cleanEmail }),
  ]);

  if (existingStudent || existingUser) {
    throw new ApiError(409, `An account with email "${cleanEmail}" already exists.`);
  }

  const studentCode = await StudentPortalService.generateUniqueStudentId();
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

  const user = await User.create({
    name: params.name.trim(),
    email: cleanEmail,
    password: crypto.randomBytes(32).toString("hex"), // Random unusable secret until activated
    role: "STUDENT",
    phone: params.phone || "",
    timezone: params.timezone || "Asia/Kolkata",
    status: "active",
    isEmailVerified: false,
    activationToken: tokenHash,
    activationExpires: expiresAt,
  });

  const student = await Student.create({
    studentId: studentCode,
    userId: user._id,
    name: params.name.trim(),
    email: cleanEmail,
    phone: params.phone || "",
    collegeName: (params as any).collegeName || "",
    semester: (params as any).semester || "",
    fieldOfStudy: (params as any).fieldOfStudy || "",
    mode: (params as any).mode === "offline" ? "offline" : "online",
    timeSlot: (params as any).timeSlot || "",
    skills: Array.isArray((params as any).skills) ? (params as any).skills : [],
    bio: (params as any).bio || "",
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
    await StudentEnrollment.create({
      studentId: student._id,
      courseId: params.courseId,
      batchId: params.batchId || undefined,
      enrolledAt: student.joiningDate,
      status: "active",
    });
  }

  await StudentInvitation.create({
    studentId: student._id,
    userId: user._id,
    email: cleanEmail,
    tokenHash,
    expiresAt,
    sentBy: params.actorUserId,
    status: "pending",
  });

  const [courseDoc, batchDoc] = await Promise.all([
    params.courseId ? StudentCourse.findById(params.courseId).select("title").lean() : null,
    params.batchId ? StudentBatch.findById(params.batchId).select("name").lean() : null,
  ]);

  const baseUrl = getClientBaseUrl();
  await sendStudentInvitationEmail({
    email: cleanEmail,
    name: student.name,
    studentId: student.studentId,
    courseName: courseDoc?.title,
    batchName: batchDoc?.name,
    portalLoginUrl: `${baseUrl}/login`,
    activationUrl: `${baseUrl}/activate?token=${rawToken}`,
  });

  await StudentPortalService.logAudit({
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
    await StudentFeeService.createInitialFeePlan({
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

export const listStudents = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { search, courseId, batchId, mentorId, status, page = "1", limit = "50" } =
    req.query as Record<string, string>;

  const filter: any = {};
  if (!isAdminOrSuperAdmin(req)) {
    const scopedIds = await getScopedStudentIds(req);
    filter._id = { $in: scopedIds || [] };
  }
  if (courseId && courseId !== "all") filter.courseId = courseId;
  if (batchId && batchId !== "all") filter.batchId = batchId;
  if (mentorId && mentorId !== "all") filter.mentorId = mentorId;
  if (status && status !== "all") filter.status = status;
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
    Student.find(filter)
      .populate("courseId", "code title")
      .populate("batchId", "code name")
      .populate("mentorId", "name email")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    Student.countDocuments(filter),
  ]);

  const studentIds = students.map((s: any) => s._id);
  const feePlans = studentIds.length
    ? await StudentFeePlan.find({ studentId: { $in: studentIds } })
        .select("studentId totalAmountInr paidAmountInr pendingAmountInr status phases")
        .lean()
    : [];
  const feeMap = new Map(feePlans.map((fp: any) => [String(fp.studentId), fp]));

  const enrichedStudents = students.map((s: any) => ({
    ...s,
    feePlan: feeMap.get(String(s._id)) || null,
  }));

  return res.status(200).json(
    new ApiResponse(
      200,
      { students: enrichedStudents, pagination: { total, page: pageNum, limit: limitNum } },
      "Students retrieved"
    )
  );
});

export const createStudent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { name, email } = req.body;
  if (!name || !email) {
    throw new ApiError(400, "Student name and email are required.");
  }

  const student = await provisionStudentAccount({
    ...req.body,
    actorUserId: req.user!.userId,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    ipAddress: req.ip,
  });

  return res.status(201).json(new ApiResponse(201, student, "Student created and invitation sent"));
});

export const bulkCreateStudents = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { students, courseId, batchId, mentorId, joiningDate } = req.body;
    if (!Array.isArray(students) || students.length === 0) {
      throw new ApiError(400, "Provide a non-empty array of students.");
    }
    if (students.length > 100) {
      throw new ApiError(400, "Maximum 100 students can be imported per batch.");
    }

    const created: any[] = [];
    const failed: Array<{ email: string; reason: string }> = [];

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
          actorUserId: req.user!.userId,
          actorName: req.user!.name || "Admin",
          actorRole: req.user!.role,
          ipAddress: req.ip,
        });
        created.push(st);
      } catch (err: any) {
        failed.push({ email: row.email || "unknown", reason: err?.message || "Failed" });
      }
    }

    return res.status(201).json(
      new ApiResponse(
        201,
        { createdCount: created.length, failedCount: failed.length, created, failed },
        `Imported ${created.length} students (${failed.length} skipped)`
      )
    );
  }
);

export const getStudentDetailById = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    await StudentPortalService.syncOverdueTasks(student._id);

    const [
      populatedStudent,
      progress,
      assignments,
      attendanceRecords,
      tickets,
      auditLogs,
      invitations,
      feePlan,
      feePayments,
      feeAuditLogs,
    ] = await Promise.all([
      Student.findById(student._id)
        .populate("courseId", "code title durationWeeks milestones")
        .populate("batchId", "code name startDate endDate timezone")
        .populate("mentorId", "name email avatar")
        .lean(),
      StudentPortalService.computeStudentProgress(student._id),
      TaskAssignment.find({ studentId: student._id })
        .populate("taskId", "title deadline maxMarks priority")
        .sort({ dueDate: -1 })
        .lean(),
      AttendanceRecord.find({ studentId: student._id })
        .populate("sessionId", "title date")
        .sort({ date: -1 })
        .limit(60)
        .lean(),
      StudentSupportTicket.find({ studentId: student._id }).sort({ createdAt: -1 }).lean(),
      StudentAuditLog.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(30).lean(),
      StudentInvitation.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(5).lean(),
      StudentFeePlan.findOne({ studentId: student._id }).lean(),
      StudentFeePayment.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(50).lean(),
      StudentFeeAuditLog.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(100).lean(),
    ]);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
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
        },
        "Student detail retrieved"
      )
    );
  }
);

export const updateStudent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const student = await assertStudentAccess(req, String(req.params.id));
  const { name, phone, courseId, batchId, mentorId, joiningDate, completionDate, timezone } =
    req.body;

  if (name !== undefined) student.name = String(name).trim();
  if (phone !== undefined) student.phone = String(phone).trim();
  if (courseId !== undefined) student.courseId = courseId || undefined;
  if (batchId !== undefined) student.batchId = batchId || undefined;
  if (mentorId !== undefined) student.mentorId = mentorId || undefined;
  if (joiningDate !== undefined) student.joiningDate = new Date(joiningDate);
  if (completionDate !== undefined)
    student.completionDate = completionDate ? new Date(completionDate) : undefined;
  if (timezone !== undefined) student.timezone = timezone;

  await student.save();

  if (courseId) {
    await StudentEnrollment.findOneAndUpdate(
      { studentId: student._id, courseId },
      { $set: { batchId: student.batchId || undefined } },
      { upsert: true }
    );
  }

  await StudentPortalService.logAudit({
    actorUserId: req.user!.userId,
    actorName: req.user!.name || "Admin",
    actorRole: req.user!.role,
    studentId: student._id,
    action: "STUDENT_UPDATED",
    entityType: "Student",
    entityId: student._id.toString(),
    ipAddress: req.ip,
  });

  return res.status(200).json(new ApiResponse(200, student, "Student updated"));
});

export const updateStudentStatus = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    const { status, suspensionReason } = req.body;
    const allowed = ["active", "inactive", "suspended", "completed"];
    if (!allowed.includes(status)) {
      throw new ApiError(400, "Invalid student status.");
    }

    const previous = student.status;
    student.status = status;
    student.suspensionReason = status === "suspended" ? suspensionReason || "" : "";
    await student.save();

    if (student.userId) {
      const userStatus =
        status === "suspended"
          ? "suspended"
          : status === "inactive"
          ? "deactivated"
          : "active";
      await User.findByIdAndUpdate(student.userId, { $set: { status: userStatus } });
      if (userStatus !== "active") {
        await RefreshToken.updateMany({ userId: student.userId }, { $set: { isRevoked: true } });
      }
    }

    await StudentPortalService.logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.name || "Admin",
      actorRole: req.user!.role,
      studentId: student._id,
      action: `STUDENT_STATUS_${status.toUpperCase()}`,
      entityType: "Student",
      entityId: student._id.toString(),
      details: { previous, newStatus: status, suspensionReason },
      ipAddress: req.ip,
    });

    return res.status(200).json(new ApiResponse(200, student, `Student status updated to ${status}`));
  }
);

export const resendStudentInvitation = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    if (!student.userId) throw new ApiError(400, "Linked user account not found.");

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    await StudentInvitation.updateMany(
      { studentId: student._id, status: "pending" },
      { $set: { status: "revoked" } }
    );

    await StudentInvitation.create({
      studentId: student._id,
      userId: student.userId,
      email: student.email,
      tokenHash,
      expiresAt,
      sentBy: req.user!.userId,
      status: "pending",
    });

    await User.findByIdAndUpdate(student.userId, {
      $set: { activationToken: tokenHash, activationExpires: expiresAt },
    });

    const [courseDoc, batchDoc] = await Promise.all([
      student.courseId ? StudentCourse.findById(student.courseId).select("title").lean() : null,
      student.batchId ? StudentBatch.findById(student.batchId).select("name").lean() : null,
    ]);

    const baseUrl = getClientBaseUrl();
    await sendStudentInvitationEmail({
      email: student.email,
      name: student.name,
      studentId: student.studentId,
      courseName: courseDoc?.title,
      batchName: batchDoc?.name,
      portalLoginUrl: `${baseUrl}/login`,
      activationUrl: `${baseUrl}/activate?token=${rawToken}`,
    });

    return res.status(200).json(new ApiResponse(200, null, "Invitation email resent"));
  }
);

export const resetStudentAccess = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    if (!student.userId) throw new ApiError(400, "Linked user account not found.");

    const { AuthService } = await import("../services/auth.service.js");
    await RefreshToken.updateMany({ userId: student.userId }, { $set: { isRevoked: true } });
    await AuthService.forgotPassword(student.email);

    await StudentPortalService.logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.name || "Admin",
      actorRole: req.user!.role,
      studentId: student._id,
      action: "STUDENT_ACCESS_RESET",
      entityType: "Student",
      entityId: student._id.toString(),
      ipAddress: req.ip,
    });

    return res
      .status(200)
      .json(new ApiResponse(200, null, "Active sessions revoked and password reset link sent."));
  }
);

// ==================== TASKS MANAGEMENT ====================

export const listAdminTasks = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const filter: any = { isArchived: false };
  if (!isAdminOrSuperAdmin(req)) {
    const mentorBatchIds = await getMentorBatchIds(req.user!.userId);
    filter.$or = [
      { createdBy: req.user!.userId },
      ...(mentorBatchIds.length > 0 ? [{ batchId: { $in: mentorBatchIds } }] : []),
    ];
  }
  if (req.query.batchId && req.query.batchId !== "all") filter.batchId = req.query.batchId;

  const tasks = await StudentTask.find(filter)
    .populate("courseId", "code title")
    .populate("batchId", "code name")
    .sort({ createdAt: -1 })
    .lean();

  const taskIds = tasks.map((t) => t._id);
  const assignments = await TaskAssignment.find({ taskId: { $in: taskIds } })
    .populate("studentId", "studentId name email")
    .lean();

  const enriched = tasks.map((t) => {
    const taskAssignments = assignments.filter((a) => a.taskId.toString() === t._id.toString());
    return {
      ...t,
      assignmentCount: taskAssignments.length,
      submittedCount: taskAssignments.filter((a) =>
        ["Submitted", "Under Review", "Resubmitted", "Approved"].includes(a.status)
      ).length,
      approvedCount: taskAssignments.filter((a) => a.status === "Approved").length,
      assignments: taskAssignments,
    };
  });

  return res.status(200).json(new ApiResponse(200, enriched, "Tasks retrieved"));
});

export const createAdminTask = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const {
    title,
    description,
    instructions,
    courseId,
    batchId,
    assignedStudentIds,
    assignToWholeBatch,
    deadline,
    priority,
    maxMarks,
    evaluationCriteria,
    submissionRequirements,
  } = req.body;

  if (!title || !deadline) {
    throw new ApiError(400, "Task title and deadline are required.");
  }

  let parsedStudentIds: string[] = [];
  if (typeof assignedStudentIds === "string") {
    try {
      parsedStudentIds = JSON.parse(assignedStudentIds);
    } catch {
      parsedStudentIds = assignedStudentIds ? assignedStudentIds.split(",").map((s) => s.trim()) : [];
    }
  } else if (Array.isArray(assignedStudentIds)) {
    parsedStudentIds = assignedStudentIds;
  }

  const wholeBatch = assignToWholeBatch === true || assignToWholeBatch === "true";
  const files = (req.files as Express.Multer.File[]) || [];
  const referenceDocuments = files.map((f) =>
    saveStudentPrivateFile("tasks", `ref_${Date.now()}`, f, 15)
  );

  const task = await StudentTask.create({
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
    createdBy: req.user!.userId,
  });

  // Resolve target students
  let targetStudents: any[] = [];
  if (wholeBatch && batchId) {
    targetStudents = await Student.find({
      batchId,
      status: { $in: ["active", "pending_activation"] },
    }).select("_id userId name email");
  } else if (parsedStudentIds.length > 0) {
    targetStudents = await Student.find({
      _id: { $in: parsedStudentIds },
    }).select("_id userId name email");
  }

  const baseUrl = getClientBaseUrl();
  for (const st of targetStudents) {
    await TaskAssignment.findOneAndUpdate(
      { taskId: task._id, studentId: st._id },
      {
        $setOnInsert: {
          taskId: task._id,
          studentId: st._id,
          status: "Assigned",
          dueDate: task.deadline,
        },
      },
      { upsert: true, new: true }
    );

    if (st.userId) {
      await StudentPortalService.notifyStudent({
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

  return res.status(201).json(new ApiResponse(201, task, "Task created and assigned"));
});

export const archiveAdminTask = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const task = await StudentTask.findByIdAndUpdate(
    req.params.id,
    { $set: { isArchived: true } },
    { new: true }
  );
  if (!task) throw new ApiError(404, "Task not found");
  return res.status(200).json(new ApiResponse(200, task, "Task archived"));
});

export const getTaskAssignmentSubmissions = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const assignment = await TaskAssignment.findById(req.params.assignmentId)
      .populate("taskId")
      .populate("studentId", "studentId name email")
      .lean();
    if (!assignment) throw new ApiError(404, "Task assignment not found");

    await assertStudentAccess(req, (assignment.studentId as any)._id.toString());

    const [submissions, feedbacks] = await Promise.all([
      TaskSubmission.find({ assignmentId: assignment._id }).sort({ version: -1 }).lean(),
      TaskFeedback.find({ assignmentId: assignment._id }).sort({ createdAt: -1 }).lean(),
    ]);

    return res.status(200).json(
      new ApiResponse(200, { assignment, submissions, feedbacks }, "Submissions retrieved")
    );
  }
);

export const evaluateTaskAssignment = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const assignment = await TaskAssignment.findById(req.params.assignmentId).populate("taskId");
    if (!assignment) throw new ApiError(404, "Task assignment not found");

    const student = await assertStudentAccess(req, assignment.studentId.toString());
    const task = assignment.taskId as any;

    const { action, marks, remarks, improvementSuggestions } = req.body;
    if (!["Under Review", "Revision Required", "Approved"].includes(action)) {
      throw new ApiError(400, "Action must be Under Review, Revision Required, or Approved.");
    }
    if (!remarks) {
      throw new ApiError(400, "Evaluation remarks/feedback are required.");
    }

    assignment.status = action;
    if (marks !== undefined && marks !== "") {
      assignment.latestMarks = Math.min(Number(marks), task?.maxMarks || 100);
    }
    assignment.latestFeedback = remarks;
    assignment.evaluatedBy = req.user!.userId as any;
    assignment.evaluatedAt = new Date();
    if (action === "Approved") {
      assignment.approvedAt = new Date();
    }
    await assignment.save();

    const feedbackAction =
      action === "Approved"
        ? "approved"
        : action === "Revision Required"
        ? "revision_requested"
        : "reviewed";

    const feedback = await TaskFeedback.create({
      assignmentId: assignment._id,
      submissionId: assignment.currentSubmissionId,
      taskId: task._id,
      studentId: student._id,
      reviewerId: req.user!.userId,
      reviewerName: req.user!.name,
      marks: assignment.latestMarks,
      maxMarks: task?.maxMarks || 100,
      remarks,
      improvementSuggestions: improvementSuggestions || "",
      action: feedbackAction,
    });

    if (student.userId) {
      const notifCategory =
        action === "Approved"
          ? "approval"
          : action === "Revision Required"
          ? "revision"
          : "feedback";
      await StudentPortalService.notifyStudent({
        studentId: student._id,
        userId: student.userId,
        title:
          action === "Approved"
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

    return res.status(200).json(new ApiResponse(200, { assignment, feedback }, "Evaluation saved"));
  }
);

export const downloadAdminTaskFile = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { assignmentId, fileId } = req.params;
    const assignment = await TaskAssignment.findById(assignmentId).lean();
    if (!assignment) throw new ApiError(404, "Assignment not found");

    await assertStudentAccess(req, assignment.studentId.toString());

    const submissions = await TaskSubmission.find({ assignmentId }).lean();
    let fileMeta: any = null;
    for (const s of submissions) {
      const found = (s.files || []).find((f) => f.fileId === fileId);
      if (found) {
        fileMeta = found;
        break;
      }
    }
    if (!fileMeta) throw new ApiError(404, "File not found");

    const fullPath = resolveStudentPrivateFilePath(fileMeta.relativePath);
    res.setHeader("Content-Disposition", `attachment; filename="${fileMeta.originalName}"`);
    res.setHeader("Content-Type", fileMeta.mimeType || "application/octet-stream");
    return fs.createReadStream(fullPath).pipe(res);
  }
);

// ==================== ATTENDANCE MANAGEMENT ====================

export const markBatchAttendance = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { batchId, date, title = "Regular Session", records, checkInCode } = req.body;
    if (!batchId || !date || !Array.isArray(records)) {
      throw new ApiError(400, "Batch ID, date, and attendance records array are required.");
    }

    const batch = await StudentBatch.findById(batchId);
    if (!batch) throw new ApiError(404, "Batch not found");
    if (!isAdminOrSuperAdmin(req) && batch.mentorId?.toString() !== req.user!.userId) {
      throw new ApiError(403, "You are not assigned as mentor for this batch.");
    }

    let checkInCodeHash: string | undefined;
    let checkInCodeExpiresAt: Date | undefined;
    if (checkInCode) {
      checkInCodeHash = crypto.createHash("sha256").update(String(checkInCode).trim()).digest("hex");
      checkInCodeExpiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000);
    }

    const session = await AttendanceSession.findOneAndUpdate(
      { batchId, date, title },
      {
        $setOnInsert: {
          batchId,
          courseId: batch.courseId,
          date,
          sessionDate: new Date(date),
          title,
          createdBy: req.user!.userId,
        },
        ...(checkInCodeHash ? { $set: { checkInCodeHash, checkInCodeExpiresAt } } : {}),
      },
      { upsert: true, new: true }
    );

    const savedRecords: any[] = [];
    for (const row of records) {
      if (!row.studentId || !["Present", "Absent", "Late", "Excused"].includes(row.status)) {
        continue;
      }

      const existing = await AttendanceRecord.findOne({
        sessionId: session._id,
        studentId: row.studentId,
      });

      if (existing) {
        if (existing.status !== row.status || existing.remarks !== (row.remarks || "")) {
          const prevStatus = existing.status;
          existing.status = row.status;
          existing.remarks = row.remarks || "";
          existing.markedBy = req.user!.userId as any;
          existing.markedAt = new Date();
          existing.history.push({
            previousStatus: prevStatus,
            newStatus: row.status,
            reason: row.reason || "Updated by instructor",
            changedBy: req.user!.userId as any,
            changedByName: req.user!.name || "Instructor",
            changedAt: new Date(),
          });
          await existing.save();
        }
        savedRecords.push(existing);
      } else {
        const rec = await AttendanceRecord.create({
          sessionId: session._id,
          studentId: row.studentId,
          batchId,
          date,
          status: row.status,
          remarks: row.remarks || "",
          markedBy: req.user!.userId,
          markedAt: new Date(),
          checkedInViaCode: false,
          history: [
            {
              newStatus: row.status,
              reason: "Initial attendance mark",
              changedBy: req.user!.userId as any,
              changedByName: req.user!.name || "Instructor",
              changedAt: new Date(),
            },
          ],
        });
        savedRecords.push(rec);
      }
    }

    return res
      .status(200)
      .json(new ApiResponse(200, { session, records: savedRecords }, "Attendance saved"));
  }
);

export const listAttendanceRecords = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { batchId, date, studentId } = req.query as Record<string, string>;
    const filter: any = {};
    if (!isAdminOrSuperAdmin(req)) {
      const scopedIds = await getScopedStudentIds(req);
      filter.studentId = { $in: scopedIds || [] };
    }
    if (batchId && batchId !== "all") filter.batchId = batchId;
    if (date) filter.date = date;
    if (studentId) filter.studentId = studentId;

    const records = await AttendanceRecord.find(filter)
      .populate("studentId", "studentId name email")
      .populate("batchId", "code name")
      .populate("sessionId", "title date")
      .sort({ date: -1 })
      .limit(500)
      .lean();

    return res.status(200).json(new ApiResponse(200, records, "Attendance records retrieved"));
  }
);

export const listAttendanceCorrectionRequests = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const filter: any = {};
    if (!isAdminOrSuperAdmin(req)) {
      const scopedIds = await getScopedStudentIds(req);
      filter.studentId = { $in: scopedIds || [] };
    }
    const requests = await AttendanceCorrectionRequest.find(filter)
      .populate("studentId", "studentId name email")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(new ApiResponse(200, requests, "Correction requests retrieved"));
  }
);

export const reviewAttendanceCorrectionRequest = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { status, reviewNote } = req.body;
    if (!["approved", "rejected"].includes(status)) {
      throw new ApiError(400, "Status must be approved or rejected.");
    }

    const reqDoc = await AttendanceCorrectionRequest.findById(req.params.id);
    if (!reqDoc) throw new ApiError(404, "Correction request not found");

    const student = await assertStudentAccess(req, reqDoc.studentId.toString());

    reqDoc.status = status;
    reqDoc.reviewNote = reviewNote || "";
    reqDoc.reviewedBy = req.user!.userId as any;
    reqDoc.reviewedAt = new Date();
    await reqDoc.save();

    if (status === "approved" && reqDoc.attendanceRecordId) {
      const record = await AttendanceRecord.findById(reqDoc.attendanceRecordId);
      if (record) {
        const prev = record.status;
        record.status = reqDoc.requestedStatus;
        record.history.push({
          previousStatus: prev,
          newStatus: reqDoc.requestedStatus,
          reason: `Correction request approved: ${reqDoc.reason}`,
          changedBy: req.user!.userId as any,
          changedByName: req.user!.name || "Instructor",
          changedAt: new Date(),
        });
        await record.save();
      }
    }

    if (student.userId) {
      await StudentPortalService.notifyStudent({
        studentId: student._id,
        userId: student.userId,
        title: `Attendance Correction ${status === "approved" ? "Approved" : "Rejected"}`,
        message: `Your correction request for ${reqDoc.date} was ${status}. ${reviewNote || ""}`,
        category: "attendance",
        referenceId: `att_corr_${reqDoc._id.toString()}_${status}`,
        link: "/student/attendance",
      });
    }

    return res.status(200).json(new ApiResponse(200, reqDoc, `Correction request ${status}`));
  }
);

// ==================== MEETINGS MANAGEMENT ====================

export const listAdminMeetings = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const filter: any = {};
  if (!isAdminOrSuperAdmin(req)) {
    const mentorBatchIds = await getMentorBatchIds(req.user!.userId);
    filter.$or = [
      { hostId: req.user!.userId },
      ...(mentorBatchIds.length > 0 ? [{ batchId: { $in: mentorBatchIds } }] : []),
    ];
  }

  const meetings = await OnlineMeeting.find(filter)
    .populate("courseId", "code title")
    .populate("batchId", "code name")
    .sort({ startTime: -1 })
    .lean();
  return res.status(200).json(new ApiResponse(200, meetings, "Meetings retrieved"));
});

export const createAdminMeeting = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const {
    title,
    description,
    agenda,
    platform,
    meetingUrl,
    startTime,
    endTime,
    timezone,
    courseId,
    batchId,
    assignedStudentIds,
  } = req.body;

  if (!title || !meetingUrl || !startTime || !endTime) {
    throw new ApiError(400, "Title, meeting URL, start time, and end time are required.");
  }

  const meeting = await OnlineMeeting.create({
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
    hostId: req.user!.userId,
    hostName: req.user!.name,
    status: "scheduled",
  });

  // Notify participants
  const studentFilter: any = { status: "active" };
  if (batchId) studentFilter.batchId = batchId;
  else if (Array.isArray(assignedStudentIds) && assignedStudentIds.length > 0) {
    studentFilter._id = { $in: assignedStudentIds };
  } else if (courseId) {
    studentFilter.courseId = courseId;
  } else {
    studentFilter._id = null;
  }

  const participants = await Student.find(studentFilter).select("_id userId name email").lean();
  for (const st of participants) {
    if (st.userId) {
      await StudentPortalService.notifyStudent({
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

  return res.status(201).json(new ApiResponse(201, meeting, "Meeting scheduled"));
});

export const updateAdminMeeting = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const meeting = await OnlineMeeting.findByIdAndUpdate(
    req.params.id,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!meeting) throw new ApiError(404, "Meeting not found");
  return res.status(200).json(new ApiResponse(200, meeting, "Meeting updated"));
});

// ==================== LEARNING RESOURCES ====================

export const listAdminResources = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const resources = await LearningResource.find()
      .populate("courseId", "code title")
      .populate("batchId", "code name")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(new ApiResponse(200, resources, "Resources retrieved"));
  }
);

export const createAdminResource = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { title, description, type, courseId, batchId, externalUrl, accessScope } = req.body;
    if (!title || !type) throw new ApiError(400, "Title and resource type are required.");

    let fileMeta: any = undefined;
    if (req.file) {
      fileMeta = saveStudentPrivateFile("resources", courseId || "general", req.file, 20);
    }

    const resource = await LearningResource.create({
      title: String(title).trim(),
      description: description || "",
      type,
      courseId: courseId || undefined,
      batchId: batchId || undefined,
      externalUrl: externalUrl || "",
      file: fileMeta,
      accessScope: accessScope || (batchId ? "batch" : courseId ? "course" : "all_students"),
      isPublished: true,
      uploadedBy: req.user!.userId,
    });

    return res.status(201).json(new ApiResponse(201, resource, "Learning resource uploaded"));
  }
);

export const deleteAdminResource = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const resource = await LearningResource.findByIdAndDelete(req.params.id);
    if (!resource) throw new ApiError(404, "Resource not found");
    return res.status(200).json(new ApiResponse(200, null, "Resource deleted"));
  }
);

// ==================== ANNOUNCEMENTS & PROGRESS ====================

export const listAnnouncements = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const announcements = await StudentAnnouncement.find()
      .populate("batchId", "code name")
      .sort({ isPinned: -1, createdAt: -1 })
      .lean();
    return res.status(200).json(new ApiResponse(200, announcements, "Announcements retrieved"));
  }
);

export const publishAnnouncement = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { title, content, priority, targetScope, batchId, targetStudentIds, isPinned, sendEmail } =
      req.body;
    if (!title || !content) {
      throw new ApiError(400, "Title and content are required.");
    }

    const announcement = await StudentAnnouncement.create({
      title: String(title).trim(),
      content: String(content).trim(),
      priority: priority || "normal",
      targetScope: targetScope || "all_active",
      batchId: batchId || undefined,
      targetStudentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      publishedBy: req.user!.userId,
      publishedByName: req.user!.name,
      isPinned: Boolean(isPinned),
      sendEmail: Boolean(sendEmail),
    });

    const studentFilter: any = { status: "active" };
    if (announcement.targetScope === "batch" && batchId) {
      studentFilter.batchId = batchId;
    } else if (
      (announcement.targetScope === "selected_students" || announcement.targetScope === "individual") &&
      announcement.targetStudentIds.length > 0
    ) {
      studentFilter._id = { $in: announcement.targetStudentIds };
    }

    const targets = await Student.find(studentFilter).select("_id userId name email").lean();
    for (const st of targets) {
      if (st.userId) {
        await StudentPortalService.notifyStudent({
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

    return res.status(201).json(new ApiResponse(201, announcement, "Announcement published"));
  }
);

export const evaluateStudentProgress = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await assertStudentAccess(req, String(req.params.id));
    const { performanceRemarks, improvementSuggestions, rating, completedMilestones } = req.body;

    if (Array.isArray(completedMilestones) && student.courseId) {
      await StudentEnrollment.findOneAndUpdate(
        { studentId: student._id, courseId: student.courseId },
        { $set: { completedMilestones } },
        { upsert: true }
      );
    }

    const computed = await StudentPortalService.computeStudentProgress(student._id);
    const progressPercent = computed?.overallProgressPercent ?? 0;

    const progressDoc = await StudentProgress.findOneAndUpdate(
      { studentId: student._id },
      {
        $set: {
          courseId: student.courseId,
          overallProgressPercent: progressPercent,
          performanceRemarks: performanceRemarks || "",
          improvementSuggestions: improvementSuggestions || "",
          rating: rating ? Number(rating) : undefined,
          evaluatedBy: req.user!.userId,
        },
        $push: {
          history: {
            progressPercent,
            remarks: performanceRemarks || "",
            improvementSuggestions: improvementSuggestions || "",
            rating: rating ? Number(rating) : undefined,
            evaluatedBy: req.user!.userId,
            evaluatedByName: req.user!.name,
            evaluatedAt: new Date(),
          },
        },
      },
      { upsert: true, new: true }
    );

    return res.status(200).json(new ApiResponse(200, progressDoc, "Student evaluation saved"));
  }
);

// ==================== SUPPORT TICKETS ====================

export const listAdminSupportTickets = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const filter: any = {};
    if (!isAdminOrSuperAdmin(req)) {
      const scopedIds = await getScopedStudentIds(req);
      filter.studentId = { $in: scopedIds || [] };
    }
    const tickets = await StudentSupportTicket.find(filter)
      .populate("studentId", "studentId name email")
      .sort({ lastReplyAt: -1, createdAt: -1 })
      .lean();
    return res.status(200).json(new ApiResponse(200, tickets, "Support tickets retrieved"));
  }
);

export const getAdminTicketDetail = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const ticket = await StudentSupportTicket.findById(req.params.ticketId)
      .populate("studentId", "studentId name email")
      .lean();
    if (!ticket) throw new ApiError(404, "Ticket not found");
    await assertStudentAccess(req, (ticket.studentId as any)._id.toString());

    const messages = await StudentTicketMessage.find({ ticketId: ticket._id })
      .sort({ createdAt: 1 })
      .lean();
    return res.status(200).json(new ApiResponse(200, { ticket, messages }, "Ticket detail retrieved"));
  }
);

export const replyAdminSupportTicket = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const ticket = await StudentSupportTicket.findById(req.params.ticketId);
    if (!ticket) throw new ApiError(404, "Ticket not found");

    const student = await assertStudentAccess(req, ticket.studentId.toString());
    const { message, status } = req.body;
    if (!message) throw new ApiError(400, "Reply message is required.");

    const msg = await StudentTicketMessage.create({
      ticketId: ticket._id,
      senderUserId: req.user!.userId,
      senderName: req.user!.name,
      senderRole: req.user!.role,
      message: String(message).trim(),
    });

    ticket.status = status || "Waiting for Student";
    ticket.lastReplyAt = new Date();
    await ticket.save();

    if (student.userId) {
      await StudentPortalService.notifyStudent({
        studentId: student._id,
        userId: student.userId,
        title: `Support Ticket Reply (${ticket.ticketNumber})`,
        message: String(message).slice(0, 160),
        category: "support",
        referenceId: `tkt_reply_${msg._id.toString()}`,
        link: "/student/support",
      });
    }

    return res.status(201).json(new ApiResponse(201, msg, "Reply sent"));
  }
);

// ==================== SUPER ADMIN SETTINGS & AUDIT LOGS ====================

export const getStudentPortalSettings = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const settings = await StudentPortalService.getSettings();
    return res.status(200).json(new ApiResponse(200, settings, "Settings retrieved"));
  }
);

export const updateStudentPortalSettings = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const settings = await StudentPortalService.getSettings();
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
        (settings as any)[key] = req.body[key];
      }
    }
    settings.updatedBy = req.user!.userId as any;
    await settings.save();
    return res.status(200).json(new ApiResponse(200, settings, "Portal settings updated"));
  }
);

export const getStudentAuditLogs = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const logs = await StudentAuditLog.find()
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return res.status(200).json(new ApiResponse(200, logs, "Audit logs retrieved"));
  }
);
