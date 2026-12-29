import mongoose from "mongoose";
import { Student } from "../models/student.model.js";
import { StudentCourse } from "../models/student-course.model.js";
import { StudentEnrollment } from "../models/student-enrollment.model.js";
import { TaskAssignment } from "../models/task-assignment.model.js";
import { AttendanceRecord } from "../models/attendance-record.model.js";
import { AttendanceSession } from "../models/attendance-session.model.js";
import { LearningResource } from "../models/learning-resource.model.js";
import {
  StudentNotification,
  StudentNotificationCategory,
} from "../models/student-notification.model.js";
import { StudentProgress } from "../models/student-progress.model.js";
import { StudentPortalSettings } from "../models/student-portal-settings.model.js";
import { StudentAuditLog } from "../models/student-audit-log.model.js";
import { getIO } from "../socket/index.js";
import { sendStudentPortalEmail } from "./student-email.service.js";

export class StudentPortalService {
  static async getSettings() {
    let settings = await StudentPortalSettings.findOne({ key: "default" });
    if (!settings) {
      settings = await StudentPortalSettings.create({ key: "default" });
    }
    return settings;
  }

  static async generateUniqueStudentId(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `NVX-STU-${year}-`;
    const latest = await Student.findOne({ studentId: { $regex: `^${prefix}` } })
      .sort({ studentId: -1 })
      .select("studentId")
      .lean();

    let nextNum = 1;
    if (latest?.studentId) {
      const parts = latest.studentId.split("-");
      const parsed = parseInt(parts[parts.length - 1], 10);
      if (!Number.isNaN(parsed)) {
        nextNum = parsed + 1;
      }
    }

    // Collision-safe loop
    for (let i = 0; i < 20; i++) {
      const candidate = `${prefix}${String(nextNum + i).padStart(4, "0")}`;
      const exists = await Student.exists({ studentId: candidate });
      if (!exists) return candidate;
    }
    return `${prefix}${Date.now().toString().slice(-6)}`;
  }

  static async notifyStudent(params: {
    studentId?: mongoose.Types.ObjectId | string;
    userId: mongoose.Types.ObjectId | string;
    title: string;
    message: string;
    category: StudentNotificationCategory;
    referenceId?: string;
    link?: string;
    email?: {
      to: string;
      studentName: string;
      subject: string;
      ctaLabel?: string;
      ctaUrl?: string;
    };
  }) {
    try {
      const payload: any = {
        studentId: params.studentId,
        userId: params.userId,
        title: params.title,
        message: params.message,
        category: params.category,
        link: params.link || "/student",
      };
      if (params.referenceId) {
        payload.referenceId = params.referenceId;
      }

      const notif = await StudentNotification.create(payload);

      try {
        const io = getIO();
        io.to(`user_${params.userId.toString()}`).emit("student_notification", notif);
      } catch {
        // Socket may not be initialized in tests
      }

      if (params.email) {
        const settings = await this.getSettings();
        if (settings.enableEmailNotifications) {
          await sendStudentPortalEmail({
            to: params.email.to,
            studentName: params.email.studentName,
            subject: params.email.subject,
            heading: params.title,
            bodyHtml: `<p>${params.message}</p>`,
            ctaLabel: params.email.ctaLabel,
            ctaUrl: params.email.ctaUrl,
          });
        }
      }

      return notif;
    } catch (err: any) {
      // Ignore duplicate notification key errors (deduplication)
      if (err?.code === 11000) return null;
      console.warn("[StudentNotification] Failed to create notification:", err?.message);
      return null;
    }
  }

  /**
   * Automatically marks overdue task assignments based on backend time.
   */
  static async syncOverdueTasks(studentId?: mongoose.Types.ObjectId | string) {
    const settings = await this.getSettings();
    if (!settings.autoOverdueEnabled) return 0;

    const now = new Date();
    const filter: any = {
      status: { $in: ["Assigned", "In Progress"] },
      dueDate: { $lt: now },
    };
    if (studentId) {
      filter.studentId = studentId;
    }

    const overdueAssignments = await TaskAssignment.find(filter)
      .populate("taskId", "title")
      .populate("studentId", "userId name email");

    if (overdueAssignments.length === 0) return 0;

    const ids = overdueAssignments.map((a) => a._id);
    await TaskAssignment.updateMany({ _id: { $in: ids } }, { $set: { status: "Overdue" } });

    for (const a of overdueAssignments) {
      const st = a.studentId as any;
      const tk = a.taskId as any;
      if (st?.userId) {
        await this.notifyStudent({
          studentId: st._id,
          userId: st.userId,
          title: "Task Overdue",
          message: `Task "${tk?.title || "Assignment"}" has passed its deadline and is now marked Overdue.`,
          category: "deadline",
          referenceId: `overdue_${a._id.toString()}`,
          link: "/student/tasks",
        });
      }
    }

    return overdueAssignments.length;
  }

  /**
   * Computes authentic student progress from database records (tasks, milestones, attendance, resources).
   */
  static async computeStudentProgress(studentId: mongoose.Types.ObjectId | string) {
    const student = await Student.findById(studentId).lean();
    if (!student) return null;

    const [assignments, attendanceRecords, batchSessions, enrollment, course, resources, progressDoc] =
      await Promise.all([
        TaskAssignment.find({ studentId }).populate("taskId", "maxMarks isArchived").lean(),
        AttendanceRecord.find({ studentId }).lean(),
        student.batchId ? AttendanceSession.countDocuments({ batchId: student.batchId }) : Promise.resolve(0),
        student.courseId
          ? StudentEnrollment.findOne({ studentId, courseId: student.courseId }).lean()
          : Promise.resolve(null),
        student.courseId ? StudentCourse.findById(student.courseId).lean() : Promise.resolve(null),
        LearningResource.find({
          isPublished: true,
          $or: [
            { accessScope: "all_students" },
            ...(student.courseId ? [{ accessScope: "course", courseId: student.courseId }] : []),
            ...(student.batchId ? [{ accessScope: "batch", batchId: student.batchId }] : []),
            { accessScope: "selected_students", allowedStudentIds: student._id },
          ],
        }).lean(),
        StudentProgress.findOne({ studentId }).lean(),
      ]);

    const activeAssignments = assignments.filter((a: any) => !a.taskId?.isArchived);
    const totalTasks = activeAssignments.length;
    const approvedTasks = activeAssignments.filter((a) => a.status === "Approved").length;
    const submittedTasks = activeAssignments.filter((a) =>
      ["Submitted", "Under Review", "Resubmitted", "Approved"].includes(a.status)
    ).length;
    const pendingTasks = activeAssignments.filter((a) =>
      ["Assigned", "In Progress", "Revision Required", "Overdue"].includes(a.status)
    ).length;
    const overdueTasks = activeAssignments.filter((a) => a.status === "Overdue").length;

    let earnedMarks = 0;
    let totalMaxMarks = 0;
    for (const a of activeAssignments as any[]) {
      if (typeof a.latestMarks === "number" && a.taskId?.maxMarks) {
        earnedMarks += a.latestMarks;
        totalMaxMarks += a.taskId.maxMarks;
      }
    }
    const averageMarksPercent = totalMaxMarks > 0 ? Math.round((earnedMarks / totalMaxMarks) * 100) : null;

    // Attendance calculation using actual recorded sessions / scheduled batch sessions
    const totalAttendanceRecords = attendanceRecords.length;
    const presentDays = attendanceRecords.filter((r) => r.status === "Present").length;
    const lateDays = attendanceRecords.filter((r) => r.status === "Late").length;
    const absentDays = attendanceRecords.filter((r) => r.status === "Absent").length;
    const excusedDays = attendanceRecords.filter((r) => r.status === "Excused").length;
    const denominator = Math.max(batchSessions, totalAttendanceRecords);
    const attendancePercent =
      denominator > 0 ? Math.round(((presentDays + lateDays) / denominator) * 100) : 0;

    // Milestones calculation
    const totalMilestones = course?.milestones?.length || 0;
    const completedMilestonesCount = enrollment?.completedMilestones?.length || 0;
    const milestonePercent =
      totalMilestones > 0 ? Math.round((completedMilestonesCount / totalMilestones) * 100) : 0;

    // Resources completion
    const totalResources = resources.length;
    const completedResources = resources.filter((r) =>
      (r.completedByStudentIds || []).some((id) => id.toString() === student._id.toString())
    ).length;
    const resourcePercent =
      totalResources > 0 ? Math.round((completedResources / totalResources) * 100) : 0;

    // Weighted overall progress based ONLY on components that actually exist
    const components: Array<{ weight: number; value: number }> = [];
    if (totalTasks > 0) {
      components.push({ weight: 0.45, value: Math.round((approvedTasks / totalTasks) * 100) });
    }
    if (totalMilestones > 0) {
      components.push({ weight: 0.3, value: milestonePercent });
    }
    if (denominator > 0) {
      components.push({ weight: 0.15, value: attendancePercent });
    }
    if (totalResources > 0) {
      components.push({ weight: 0.1, value: resourcePercent });
    }

    let overallProgressPercent = 0;
    if (components.length > 0) {
      const totalWeight = components.reduce((s, c) => s + c.weight, 0);
      overallProgressPercent = Math.round(
        components.reduce((s, c) => s + c.value * (c.weight / totalWeight), 0)
      );
    }

    return {
      overallProgressPercent,
      tasks: {
        total: totalTasks,
        approved: approvedTasks,
        submitted: submittedTasks,
        pending: pendingTasks,
        overdue: overdueTasks,
        averageMarksPercent,
      },
      attendance: {
        totalSessions: denominator,
        recordedSessions: totalAttendanceRecords,
        present: presentDays,
        late: lateDays,
        absent: absentDays,
        excused: excusedDays,
        percentage: attendancePercent,
      },
      milestones: {
        total: totalMilestones,
        completed: completedMilestonesCount,
        percentage: milestonePercent,
      },
      resources: {
        total: totalResources,
        completed: completedResources,
        percentage: resourcePercent,
      },
      evaluation: progressDoc || null,
    };
  }

  static async logAudit(params: {
    actorUserId?: mongoose.Types.ObjectId | string;
    actorName: string;
    actorRole: string;
    studentId?: mongoose.Types.ObjectId | string;
    action: string;
    entityType: string;
    entityId?: string;
    details?: Record<string, any>;
    ipAddress?: string;
  }) {
    try {
      await StudentAuditLog.create({
        actorUserId: params.actorUserId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        studentId: params.studentId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        details: params.details,
        ipAddress: params.ipAddress || "127.0.0.1",
      });
    } catch (err) {
      console.warn("[StudentAuditLog] Failed to write audit log:", err);
    }
  }
}
