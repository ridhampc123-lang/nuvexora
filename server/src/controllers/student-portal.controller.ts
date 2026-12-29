import { Response } from "express";
import fs from "fs";
import crypto from "crypto";
import { AuthenticatedRequest } from "../types/index.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { Student } from "../models/student.model.js";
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
import { StudentNotification } from "../models/student-notification.model.js";
import { StudentSupportTicket } from "../models/student-support-ticket.model.js";
import { StudentTicketMessage } from "../models/student-ticket-message.model.js";
import { CertificateService } from "../models/certificate-service.model.js";
import { CertificateApplication } from "../models/certificate-application.model.js";
import { CertificatePayment } from "../models/certificate-payment.model.js";
import { Certificate } from "../models/certificate.model.js";
import { StudentPortalService } from "../services/student-portal.service.js";
import {
  resolveStudentPrivateFilePath,
  saveStudentPrivateFile,
} from "../helpers/student-storage.helper.js";
import { User } from "../models/user.model.js";

async function requireStudentRecord(req: AuthenticatedRequest) {
  if (!req.user?.userId) {
    throw new ApiError(401, "Authentication required");
  }
  const student = await Student.findOne({
    $or: [{ userId: req.user.userId }, { email: req.user.email.toLowerCase() }],
  })
    .populate("courseId", "code title description durationWeeks milestones")
    .populate("batchId", "code name startDate endDate timezone scheduleDays status")
    .populate("mentorId", "name email avatar");

  if (!student) {
    throw new ApiError(404, "Student profile not found for this account.");
  }
  if (student.status === "suspended") {
    throw new ApiError(403, student.suspensionReason || "Your student account is suspended.");
  }
  if (student.status === "inactive" || student.status === "pending_activation") {
    throw new ApiError(403, `Your student account is ${student.status}.`);
  }
  return student;
}

export const getStudentDashboard = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const student = await requireStudentRecord(req);
  await StudentPortalService.syncOverdueTasks(student._id);

  // Update lastActiveAt quietly
  Student.updateOne({ _id: student._id }, { $set: { lastActiveAt: new Date() } }).catch(() => {});

  const now = new Date();
  const [
    progress,
    assignments,
    upcomingMeetings,
    announcements,
    recentFeedback,
    notifications,
    issuedCertificatesCount,
  ] = await Promise.all([
    StudentPortalService.computeStudentProgress(student._id),
    TaskAssignment.find({ studentId: student._id })
      .populate("taskId", "title deadline priority maxMarks isArchived")
      .sort({ dueDate: 1 })
      .lean(),
    OnlineMeeting.find({
      status: { $in: ["scheduled", "rescheduled"] },
      endTime: { $gte: now },
      $or: [
        ...(student.batchId ? [{ batchId: (student.batchId as any)._id || student.batchId }] : []),
        { assignedStudentIds: student._id },
      ],
    })
      .sort({ startTime: 1 })
      .limit(5)
      .lean(),
    StudentAnnouncement.find({
      $or: [
        { targetScope: "all_active" },
        ...(student.batchId
          ? [{ targetScope: "batch", batchId: (student.batchId as any)._id || student.batchId }]
          : []),
        { targetScope: { $in: ["selected_students", "individual"] }, targetStudentIds: student._id },
      ],
    })
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(5)
      .lean(),
    TaskFeedback.find({ studentId: student._id })
      .populate("taskId", "title")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    StudentNotification.find({ userId: req.user!.userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    Certificate.countDocuments({
      $or: [{ userId: req.user!.userId }, { recipientEmail: student.email.toLowerCase() }],
      status: "valid",
    }),
  ]);

  const activeAssignments = assignments.filter((a: any) => !a.taskId?.isArchived);
  const pendingAssignments = activeAssignments.filter((a) =>
    ["Assigned", "In Progress", "Revision Required", "Overdue"].includes(a.status)
  );
  const completedAssignments = activeAssignments.filter((a) => a.status === "Approved");
  const upcomingDeadlines = pendingAssignments
    .filter((a) => new Date(a.dueDate) >= now)
    .slice(0, 5);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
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
      },
      "Student dashboard retrieved successfully"
    )
  );
});

export const getStudentProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const student = await requireStudentRecord(req);
  return res.status(200).json(new ApiResponse(200, student, "Student profile retrieved"));
});

export const updateStudentProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const student = await requireStudentRecord(req);
  const allowed = ["phone", "bio", "skills", "address", "emergencyContact", "timezone"];
  const update: Record<string, any> = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      update[key] = req.body[key];
    }
  }
  const updated = await Student.findByIdAndUpdate(
    student._id,
    { $set: update },
    { new: true, runValidators: true }
  )
    .populate("courseId", "code title description durationWeeks")
    .populate("batchId", "code name startDate endDate timezone")
    .populate("mentorId", "name email avatar");

  if (update.phone !== undefined || update.address !== undefined || update.timezone !== undefined) {
    await User.findByIdAndUpdate(req.user!.userId, {
      $set: {
        ...(update.phone !== undefined ? { phone: update.phone } : {}),
        ...(update.address !== undefined ? { address: update.address } : {}),
        ...(update.timezone !== undefined ? { timezone: update.timezone } : {}),
      },
    });
  }

  return res.status(200).json(new ApiResponse(200, updated, "Profile updated successfully"));
});

// ==================== TASKS & SUBMISSIONS ====================

export const getStudentTasks = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const student = await requireStudentRecord(req);
  await StudentPortalService.syncOverdueTasks(student._id);

  const statusFilter = req.query.status as string | undefined;
  const query: any = { studentId: student._id };
  if (statusFilter && statusFilter !== "all") {
    query.status = statusFilter;
  }

  const assignments = await TaskAssignment.find(query)
    .populate("taskId")
    .populate("currentSubmissionId")
    .sort({ dueDate: 1 })
    .lean();

  const filtered = assignments.filter((a: any) => a.taskId && !a.taskId.isArchived);
  return res.status(200).json(new ApiResponse(200, filtered, "Student tasks retrieved"));
});

export const getStudentTaskDetail = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const student = await requireStudentRecord(req);
  await StudentPortalService.syncOverdueTasks(student._id);

  const assignment = await TaskAssignment.findOne({
    _id: req.params.assignmentId,
    studentId: student._id,
  })
    .populate("taskId")
    .lean();

  if (!assignment || !(assignment.taskId as any)) {
    throw new ApiError(404, "Task assignment not found");
  }

  const [submissions, feedbackHistory] = await Promise.all([
    TaskSubmission.find({ assignmentId: assignment._id, studentId: student._id })
      .sort({ version: -1 })
      .lean(),
    TaskFeedback.find({ assignmentId: assignment._id, studentId: student._id })
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return res.status(200).json(
    new ApiResponse(200, { assignment, submissions, feedbackHistory }, "Task detail retrieved")
  );
});

export const updateStudentTaskStatus = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const { status } = req.body;
    if (!["In Progress"].includes(status)) {
      throw new ApiError(400, "Students can only transition a task to In Progress.");
    }

    const assignment = await TaskAssignment.findOne({
      _id: req.params.assignmentId,
      studentId: student._id,
    });
    if (!assignment) {
      throw new ApiError(404, "Task assignment not found");
    }
    if (!["Assigned", "Overdue"].includes(assignment.status)) {
      throw new ApiError(400, `Cannot move task from ${assignment.status} to In Progress.`);
    }

    assignment.status = "In Progress";
    await assignment.save();
    return res.status(200).json(new ApiResponse(200, assignment, "Task marked In Progress"));
  }
);

export const submitStudentAssignment = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const assignment = await TaskAssignment.findOne({
      _id: req.params.assignmentId,
      studentId: student._id,
    });

    if (!assignment) {
      throw new ApiError(404, "Task assignment not found");
    }
    if (assignment.status === "Approved") {
      throw new ApiError(400, "This task has already been approved.");
    }

    const task = await StudentTask.findById(assignment.taskId);
    if (!task || task.isArchived) {
      throw new ApiError(404, "Task no longer exists");
    }

    const files = (req.files as Express.Multer.File[]) || [];
    const comments = String(req.body.comments || "").trim();
    if (files.length === 0 && !comments) {
      throw new ApiError(400, "Please upload at least one file or provide submission comments.");
    }

    const settings = await StudentPortalService.getSettings();
    const savedFiles = files.map((file) =>
      saveStudentPrivateFile(
        "submissions",
        `${student._id.toString()}_${assignment._id.toString()}`,
        file,
        settings.maxUploadSizeMb,
        task.allowedFileTypes
      )
    );

    const latestSub = await TaskSubmission.findOne({ assignmentId: assignment._id })
      .sort({ version: -1 })
      .select("version")
      .lean();
    const nextVersion = (latestSub?.version || 0) + 1;
    const isResubmission =
      assignment.status === "Revision Required" || nextVersion > 1;

    const submission = await TaskSubmission.create({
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
    assignment.currentSubmissionId = submission._id as any;
    assignment.submittedAt = new Date();
    await assignment.save();

    await StudentPortalService.logAudit({
      actorUserId: req.user!.userId,
      actorName: student.name,
      actorRole: "STUDENT",
      studentId: student._id,
      action: isResubmission ? "TASK_RESUBMITTED" : "TASK_SUBMITTED",
      entityType: "TaskSubmission",
      entityId: submission._id.toString(),
      details: { taskId: task._id.toString(), version: nextVersion, fileCount: savedFiles.length },
      ipAddress: req.ip,
    });

    return res.status(201).json(
      new ApiResponse(
        201,
        { assignment, submission },
        isResubmission ? "Assignment resubmitted successfully" : "Assignment submitted successfully"
      )
    );
  }
);

export const downloadStudentTaskFile = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const { fileId } = req.params;
    const { type, assignmentId } = req.query as { type?: string; assignmentId?: string };

    const assignment = await TaskAssignment.findOne({
      _id: assignmentId,
      studentId: student._id,
    }).populate("taskId");

    if (!assignment) {
      throw new ApiError(403, "Unauthorized access to task file.");
    }

    let fileMeta: any = null;
    if (type === "reference") {
      const task = assignment.taskId as any;
      fileMeta = (task?.referenceDocuments || []).find((f: any) => f.fileId === fileId);
    } else {
      const submissions = await TaskSubmission.find({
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
      throw new ApiError(404, "File not found.");
    }

    const fullPath = resolveStudentPrivateFilePath(fileMeta.relativePath);
    res.setHeader("Content-Disposition", `attachment; filename="${fileMeta.originalName}"`);
    res.setHeader("Content-Type", fileMeta.mimeType || "application/octet-stream");
    return fs.createReadStream(fullPath).pipe(res);
  }
);

// ==================== ATTENDANCE ====================

export const getStudentAttendance = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const month = req.query.month as string | undefined; // YYYY-MM

    const recordFilter: any = { studentId: student._id };
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      recordFilter.date = { $regex: `^${month}` };
    }

    const [records, correctionRequests, progress] = await Promise.all([
      AttendanceRecord.find(recordFilter)
        .populate("sessionId", "title date scheduledStartTime scheduledEndTime")
        .sort({ date: -1 })
        .lean(),
      AttendanceCorrectionRequest.find({ studentId: student._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      StudentPortalService.computeStudentProgress(student._id),
    ]);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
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
        },
        "Student attendance retrieved"
      )
    );
  }
);

export const submitAttendanceCorrectionRequest = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const settings = await StudentPortalService.getSettings();
    if (!settings.allowStudentCorrectionRequests) {
      throw new ApiError(403, "Attendance correction requests are currently disabled by administration.");
    }

    const { attendanceRecordId, date, requestedStatus, reason } = req.body;
    if (!date || !requestedStatus || !reason) {
      throw new ApiError(400, "Date, requested status, and reason are required.");
    }

    let currentStatus = "Absent";
    let sessionId: any = undefined;
    if (attendanceRecordId) {
      const rec = await AttendanceRecord.findOne({
        _id: attendanceRecordId,
        studentId: student._id,
      });
      if (!rec) throw new ApiError(404, "Attendance record not found.");
      currentStatus = rec.status;
      sessionId = rec.sessionId;
    }

    const reqDoc = await AttendanceCorrectionRequest.create({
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
      .json(new ApiResponse(201, reqDoc, "Attendance correction request submitted"));
  }
);

export const checkInWithSessionCode = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const { sessionId, code } = req.body;
    if (!sessionId || !code) {
      throw new ApiError(400, "Session ID and check-in code are required.");
    }
    if (!student.batchId) {
      throw new ApiError(400, "You are not assigned to a batch.");
    }

    const batchId = (student.batchId as any)._id || student.batchId;
    const session = await AttendanceSession.findOne({
      _id: sessionId,
      batchId,
    }).select("+checkInCodeHash");

    if (!session || !session.checkInCodeHash) {
      throw new ApiError(404, "Check-in code is not active for this session.");
    }
    if (session.checkInCodeExpiresAt && session.checkInCodeExpiresAt < new Date()) {
      throw new ApiError(400, "Check-in code has expired.");
    }

    const providedHash = crypto.createHash("sha256").update(String(code).trim()).digest("hex");
    if (providedHash !== session.checkInCodeHash) {
      throw new ApiError(400, "Invalid check-in code.");
    }

    const existing = await AttendanceRecord.findOne({
      sessionId: session._id,
      studentId: student._id,
    });
    if (existing) {
      throw new ApiError(409, "Attendance is already recorded for this session.");
    }

    const record = await AttendanceRecord.create({
      sessionId: session._id,
      studentId: student._id,
      batchId,
      date: session.date,
      status: "Present",
      remarks: "Checked in via session code",
      markedBy: req.user!.userId,
      markedAt: new Date(),
      checkedInViaCode: true,
      history: [
        {
          newStatus: "Present",
          reason: "Verified session check-in code",
          changedBy: req.user!.userId as any,
          changedByName: student.name,
          changedAt: new Date(),
        },
      ],
    });

    return res.status(201).json(new ApiResponse(201, record, "Attendance checked in successfully"));
  }
);

// ==================== MEETINGS ====================

export const getStudentMeetings = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const student = await requireStudentRecord(req);
  const batchId = student.batchId ? (student.batchId as any)._id || student.batchId : null;
  const courseId = student.courseId ? (student.courseId as any)._id || student.courseId : null;

  const meetings = await OnlineMeeting.find({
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
    .json(new ApiResponse(200, { upcoming, past, all: meetings }, "Meetings retrieved"));
});

// ==================== LEARNING RESOURCES ====================

export const getStudentLearningResources = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const batchId = student.batchId ? (student.batchId as any)._id || student.batchId : null;
    const courseId = student.courseId ? (student.courseId as any)._id || student.courseId : null;

    const resources = await LearningResource.find({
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
      isCompleted: (r.completedByStudentIds || []).some(
        (id) => id.toString() === student._id.toString()
      ),
    }));

    return res.status(200).json(new ApiResponse(200, mapped, "Learning resources retrieved"));
  }
);

export const toggleLearningResourceCompletion = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const resource = await LearningResource.findById(req.params.resourceId);
    if (!resource || !resource.isPublished) {
      throw new ApiError(404, "Learning resource not found");
    }

    const already = resource.completedByStudentIds.some(
      (id) => id.toString() === student._id.toString()
    );
    if (already) {
      resource.completedByStudentIds = resource.completedByStudentIds.filter(
        (id) => id.toString() !== student._id.toString()
      );
    } else {
      resource.completedByStudentIds.push(student._id as any);
    }
    await resource.save();

    return res.status(200).json(
      new ApiResponse(
        200,
        { resourceId: resource._id, isCompleted: !already },
        !already ? "Marked resource as completed" : "Marked resource as incomplete"
      )
    );
  }
);

export const downloadLearningResource = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const resource = await LearningResource.findById(req.params.resourceId).lean();
    if (!resource || !resource.isPublished || !resource.file) {
      throw new ApiError(404, "Downloadable resource not found");
    }

    const batchId = student.batchId ? ((student.batchId as any)._id || student.batchId).toString() : null;
    const courseId = student.courseId ? ((student.courseId as any)._id || student.courseId).toString() : null;

    const authorized =
      resource.accessScope === "all_students" ||
      (resource.accessScope === "course" && resource.courseId?.toString() === courseId) ||
      (resource.accessScope === "batch" && resource.batchId?.toString() === batchId) ||
      (resource.accessScope === "selected_students" &&
        (resource.allowedStudentIds || []).some((id) => id.toString() === student._id.toString()));

    if (!authorized) {
      throw new ApiError(403, "You are not authorized to access this resource.");
    }

    const fullPath = resolveStudentPrivateFilePath(resource.file.relativePath);
    res.setHeader("Content-Disposition", `attachment; filename="${resource.file.originalName}"`);
    res.setHeader("Content-Type", resource.file.mimeType || "application/octet-stream");
    return fs.createReadStream(fullPath).pipe(res);
  }
);

// ==================== PROGRESS ====================

export const getStudentProgress = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const student = await requireStudentRecord(req);
  await StudentPortalService.syncOverdueTasks(student._id);

  const [progress, course, enrollment, feedbacks] = await Promise.all([
    StudentPortalService.computeStudentProgress(student._id),
    student.courseId ? StudentCourse.findById((student.courseId as any)._id || student.courseId).lean() : null,
    student.courseId
      ? StudentEnrollment.findOne({
          studentId: student._id,
          courseId: (student.courseId as any)._id || student.courseId,
        }).lean()
      : null,
    TaskFeedback.find({ studentId: student._id })
      .populate("taskId", "title maxMarks")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        progress,
        course,
        completedMilestones: enrollment?.completedMilestones || [],
        feedbacks,
      },
      "Student progress retrieved"
    )
  );
});

// ==================== ANNOUNCEMENTS & NOTIFICATIONS ====================

export const getStudentAnnouncements = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const batchId = student.batchId ? (student.batchId as any)._id || student.batchId : null;

    const announcements = await StudentAnnouncement.find({
      $or: [
        { targetScope: "all_active" },
        ...(batchId ? [{ targetScope: "batch", batchId }] : []),
        { targetScope: { $in: ["selected_students", "individual"] }, targetStudentIds: student._id },
      ],
    })
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json(new ApiResponse(200, announcements, "Announcements retrieved"));
  }
);

export const getStudentNotifications = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    await requireStudentRecord(req);
    const notifications = await StudentNotification.find({ userId: req.user!.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.status(200).json(new ApiResponse(200, notifications, "Notifications retrieved"));
  }
);

export const markStudentNotificationRead = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    await requireStudentRecord(req);
    const updated = await StudentNotification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.userId },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    return res.status(200).json(new ApiResponse(200, updated, "Notification marked as read"));
  }
);

export const markAllStudentNotificationsRead = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    await requireStudentRecord(req);
    await StudentNotification.updateMany(
      { userId: req.user!.userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return res.status(200).json(new ApiResponse(200, null, "All notifications marked as read"));
  }
);

// ==================== SUPPORT TICKETS ====================

export const getStudentSupportTickets = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const tickets = await StudentSupportTicket.find({ studentId: student._id })
      .sort({ lastReplyAt: -1, createdAt: -1 })
      .lean();
    return res.status(200).json(new ApiResponse(200, tickets, "Support tickets retrieved"));
  }
);

export const createStudentSupportTicket = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const { subject, category, description, priority } = req.body;
    if (!subject || !description) {
      throw new ApiError(400, "Subject and description are required.");
    }

    const files = (req.files as Express.Multer.File[]) || [];
    const attachments = files.map((f) =>
      saveStudentPrivateFile("tickets", student._id.toString(), f, 10)
    );

    const ticketNumber = `TKT-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
    const ticket = await StudentSupportTicket.create({
      ticketNumber,
      studentId: student._id,
      userId: req.user!.userId,
      subject: String(subject).trim(),
      category: category || "Academic",
      description: String(description).trim(),
      priority: priority || "medium",
      status: "Open",
      assignedTo: (student.mentorId as any)?._id || student.mentorId || undefined,
      attachments,
      lastReplyAt: new Date(),
    });

    await StudentTicketMessage.create({
      ticketId: ticket._id,
      senderUserId: req.user!.userId,
      senderName: student.name,
      senderRole: "STUDENT",
      message: String(description).trim(),
      attachments,
    });

    return res.status(201).json(new ApiResponse(201, ticket, "Support ticket created"));
  }
);

export const getStudentTicketDetail = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const ticket = await StudentSupportTicket.findOne({
      _id: req.params.ticketId,
      studentId: student._id,
    }).lean();

    if (!ticket) {
      throw new ApiError(404, "Support ticket not found.");
    }

    const messages = await StudentTicketMessage.find({ ticketId: ticket._id })
      .sort({ createdAt: 1 })
      .lean();

    return res.status(200).json(new ApiResponse(200, { ticket, messages }, "Ticket detail retrieved"));
  }
);

export const replyStudentSupportTicket = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const ticket = await StudentSupportTicket.findOne({
      _id: req.params.ticketId,
      studentId: student._id,
    });

    if (!ticket) {
      throw new ApiError(404, "Support ticket not found.");
    }
    if (ticket.status === "Closed") {
      throw new ApiError(400, "Cannot reply to a closed ticket.");
    }

    const messageText = String(req.body.message || "").trim();
    const files = (req.files as Express.Multer.File[]) || [];
    if (!messageText && files.length === 0) {
      throw new ApiError(400, "Message or attachment is required.");
    }

    const attachments = files.map((f) =>
      saveStudentPrivateFile("tickets", student._id.toString(), f, 10)
    );

    const msg = await StudentTicketMessage.create({
      ticketId: ticket._id,
      senderUserId: req.user!.userId,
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

    return res.status(201).json(new ApiResponse(201, msg, "Reply sent"));
  }
);

export const downloadStudentTicketAttachment = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const ticket = await StudentSupportTicket.findOne({
      _id: req.params.ticketId,
      studentId: student._id,
    }).lean();
    if (!ticket) {
      throw new ApiError(403, "Unauthorized access to ticket attachment.");
    }

    const messages = await StudentTicketMessage.find({ ticketId: ticket._id }).lean();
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
      throw new ApiError(404, "Attachment not found.");
    }

    const fullPath = resolveStudentPrivateFilePath(fileMeta.relativePath);
    res.setHeader("Content-Disposition", `attachment; filename="${fileMeta.originalName}"`);
    res.setHeader("Content-Type", fileMeta.mimeType || "application/octet-stream");
    return fs.createReadStream(fullPath).pipe(res);
  }
);

// ==================== CALENDAR ====================

export const getStudentCalendar = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const student = await requireStudentRecord(req);
  const batchId = student.batchId ? (student.batchId as any)._id || student.batchId : null;

  const [assignments, meetings, sessions, announcements] = await Promise.all([
    TaskAssignment.find({ studentId: student._id })
      .populate("taskId", "title priority isArchived")
      .lean(),
    OnlineMeeting.find({
      status: { $ne: "cancelled" },
      $or: [
        ...(batchId ? [{ batchId }] : []),
        { assignedStudentIds: student._id },
      ],
    }).lean(),
    batchId ? AttendanceSession.find({ batchId }).lean() : Promise.resolve([]),
    StudentAnnouncement.find({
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

  const events: Array<{
    id: string;
    title: string;
    date: string;
    endDate?: string;
    type: "deadline" | "meeting" | "session" | "announcement";
    status?: string;
    meta?: Record<string, any>;
  }> = [];

  for (const a of assignments as any[]) {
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

  return res.status(200).json(new ApiResponse(200, events, "Calendar events retrieved"));
});

// ==================== CERTIFICATES INTEGRATION ====================

export const getStudentCertificates = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await requireStudentRecord(req);
    const email = student.email.toLowerCase();
    const userId = req.user!.userId;

    const [services, applications, payments, certificates] = await Promise.all([
      CertificateService.find({ isActive: true, isDeleted: false })
        .populate("categoryId", "name")
        .select("title slug code courseName description basePricePaise formatPricing durations instantIssuance")
        .sort({ createdAt: -1 })
        .lean(),
      CertificateApplication.find({
        $or: [{ userId }, { email }],
        isDeleted: false,
      })
        .populate("serviceId", "title courseName")
        .sort({ createdAt: -1 })
        .lean(),
      CertificatePayment.find({
        $or: [{ userId }, { applicantEmail: email }],
      })
        .sort({ createdAt: -1 })
        .lean(),
      Certificate.find({
        $or: [{ userId }, { recipientEmail: email }],
      })
        .sort({ issuedAt: -1 })
        .lean(),
    ]);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          services,
          applications,
          payments,
          certificates,
          enrollmentStatus: student.status,
        },
        "Certificate records retrieved"
      )
    );
  }
);
