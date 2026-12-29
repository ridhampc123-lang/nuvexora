"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StudentPortalService = void 0;
const student_model_js_1 = require("../models/student.model.js");
const student_course_model_js_1 = require("../models/student-course.model.js");
const student_enrollment_model_js_1 = require("../models/student-enrollment.model.js");
const task_assignment_model_js_1 = require("../models/task-assignment.model.js");
const attendance_record_model_js_1 = require("../models/attendance-record.model.js");
const attendance_session_model_js_1 = require("../models/attendance-session.model.js");
const learning_resource_model_js_1 = require("../models/learning-resource.model.js");
const student_notification_model_js_1 = require("../models/student-notification.model.js");
const student_progress_model_js_1 = require("../models/student-progress.model.js");
const student_portal_settings_model_js_1 = require("../models/student-portal-settings.model.js");
const student_audit_log_model_js_1 = require("../models/student-audit-log.model.js");
const index_js_1 = require("../socket/index.js");
const student_email_service_js_1 = require("./student-email.service.js");
class StudentPortalService {
    static async getSettings() {
        let settings = await student_portal_settings_model_js_1.StudentPortalSettings.findOne({ key: "default" });
        if (!settings) {
            settings = await student_portal_settings_model_js_1.StudentPortalSettings.create({ key: "default" });
        }
        return settings;
    }
    static async generateUniqueStudentId() {
        const year = new Date().getFullYear();
        const prefix = `NVX-STU-${year}-`;
        const latest = await student_model_js_1.Student.findOne({ studentId: { $regex: `^${prefix}` } })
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
            const exists = await student_model_js_1.Student.exists({ studentId: candidate });
            if (!exists)
                return candidate;
        }
        return `${prefix}${Date.now().toString().slice(-6)}`;
    }
    static async notifyStudent(params) {
        try {
            const payload = {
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
            const notif = await student_notification_model_js_1.StudentNotification.create(payload);
            try {
                const io = (0, index_js_1.getIO)();
                io.to(`user_${params.userId.toString()}`).emit("student_notification", notif);
            }
            catch {
                // Socket may not be initialized in tests
            }
            if (params.email) {
                const settings = await this.getSettings();
                if (settings.enableEmailNotifications) {
                    await (0, student_email_service_js_1.sendStudentPortalEmail)({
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
        }
        catch (err) {
            // Ignore duplicate notification key errors (deduplication)
            if (err?.code === 11000)
                return null;
            console.warn("[StudentNotification] Failed to create notification:", err?.message);
            return null;
        }
    }
    /**
     * Automatically marks overdue task assignments based on backend time.
     */
    static async syncOverdueTasks(studentId) {
        const settings = await this.getSettings();
        if (!settings.autoOverdueEnabled)
            return 0;
        const now = new Date();
        const filter = {
            status: { $in: ["Assigned", "In Progress"] },
            dueDate: { $lt: now },
        };
        if (studentId) {
            filter.studentId = studentId;
        }
        const overdueAssignments = await task_assignment_model_js_1.TaskAssignment.find(filter)
            .populate("taskId", "title")
            .populate("studentId", "userId name email");
        if (overdueAssignments.length === 0)
            return 0;
        const ids = overdueAssignments.map((a) => a._id);
        await task_assignment_model_js_1.TaskAssignment.updateMany({ _id: { $in: ids } }, { $set: { status: "Overdue" } });
        for (const a of overdueAssignments) {
            const st = a.studentId;
            const tk = a.taskId;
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
    static async computeStudentProgress(studentId) {
        const student = await student_model_js_1.Student.findById(studentId).lean();
        if (!student)
            return null;
        const [assignments, attendanceRecords, batchSessions, enrollment, course, resources, progressDoc] = await Promise.all([
            task_assignment_model_js_1.TaskAssignment.find({ studentId }).populate("taskId", "maxMarks isArchived").lean(),
            attendance_record_model_js_1.AttendanceRecord.find({ studentId }).lean(),
            student.batchId ? attendance_session_model_js_1.AttendanceSession.countDocuments({ batchId: student.batchId }) : Promise.resolve(0),
            student.courseId
                ? student_enrollment_model_js_1.StudentEnrollment.findOne({ studentId, courseId: student.courseId }).lean()
                : Promise.resolve(null),
            student.courseId ? student_course_model_js_1.StudentCourse.findById(student.courseId).lean() : Promise.resolve(null),
            learning_resource_model_js_1.LearningResource.find({
                isPublished: true,
                $or: [
                    { accessScope: "all_students" },
                    ...(student.courseId ? [{ accessScope: "course", courseId: student.courseId }] : []),
                    ...(student.batchId ? [{ accessScope: "batch", batchId: student.batchId }] : []),
                    { accessScope: "selected_students", allowedStudentIds: student._id },
                ],
            }).lean(),
            student_progress_model_js_1.StudentProgress.findOne({ studentId }).lean(),
        ]);
        const activeAssignments = assignments.filter((a) => !a.taskId?.isArchived);
        const totalTasks = activeAssignments.length;
        const approvedTasks = activeAssignments.filter((a) => a.status === "Approved").length;
        const submittedTasks = activeAssignments.filter((a) => ["Submitted", "Under Review", "Resubmitted", "Approved"].includes(a.status)).length;
        const pendingTasks = activeAssignments.filter((a) => ["Assigned", "In Progress", "Revision Required", "Overdue"].includes(a.status)).length;
        const overdueTasks = activeAssignments.filter((a) => a.status === "Overdue").length;
        let earnedMarks = 0;
        let totalMaxMarks = 0;
        for (const a of activeAssignments) {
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
        const attendancePercent = denominator > 0 ? Math.round(((presentDays + lateDays) / denominator) * 100) : 0;
        // Milestones calculation
        const totalMilestones = course?.milestones?.length || 0;
        const completedMilestonesCount = enrollment?.completedMilestones?.length || 0;
        const milestonePercent = totalMilestones > 0 ? Math.round((completedMilestonesCount / totalMilestones) * 100) : 0;
        // Resources completion
        const totalResources = resources.length;
        const completedResources = resources.filter((r) => (r.completedByStudentIds || []).some((id) => id.toString() === student._id.toString())).length;
        const resourcePercent = totalResources > 0 ? Math.round((completedResources / totalResources) * 100) : 0;
        // Weighted overall progress based ONLY on components that actually exist
        const components = [];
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
            overallProgressPercent = Math.round(components.reduce((s, c) => s + c.value * (c.weight / totalWeight), 0));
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
    static async logAudit(params) {
        try {
            await student_audit_log_model_js_1.StudentAuditLog.create({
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
        }
        catch (err) {
            console.warn("[StudentAuditLog] Failed to write audit log:", err);
        }
    }
}
exports.StudentPortalService = StudentPortalService;
