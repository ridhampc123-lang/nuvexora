"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const assert_1 = __importDefault(require("assert"));
const http_1 = __importDefault(require("http"));
const crypto_1 = __importDefault(require("crypto"));
const app_js_1 = require("../app.js");
const db_js_1 = require("../config/db.js");
const permission_registry_js_1 = require("../registry/permission-registry.js");
const user_model_js_1 = require("../models/user.model.js");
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
const student_support_ticket_model_js_1 = require("../models/student-support-ticket.model.js");
const student_ticket_message_model_js_1 = require("../models/student-ticket-message.model.js");
const student_notification_model_js_1 = require("../models/student-notification.model.js");
const student_audit_log_model_js_1 = require("../models/student-audit-log.model.js");
async function reqJson(baseUrl, method, path, token, body) {
    const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    let data = null;
    try {
        data = await res.json();
    }
    catch {
        data = null;
    }
    return { status: res.status, data };
}
async function runTests() {
    await (0, db_js_1.connectDB)();
    await (0, permission_registry_js_1.syncPermissionRegistryToDB)();
    const server = http_1.default.createServer(app_js_1.app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
    const ts = Date.now();
    const cleanupUsers = [];
    const cleanupStudents = [];
    let courseId = "";
    let batchId = "";
    let taskId = "";
    let meetingId = "";
    let resourceId = "";
    let ticketId = "";
    try {
        console.log("🧪 1. Creating Admin, Mentor, and Unrelated Student fixtures...");
        const adminUser = await user_model_js_1.User.create({
            name: "Test Super Admin",
            email: `sa.stu.${ts}@softverra.test`,
            password: "Password@123!",
            role: "SUPER_ADMIN",
            status: "active",
        });
        cleanupUsers.push(adminUser._id.toString());
        const mentorUser = await user_model_js_1.User.create({
            name: "Test Mentor",
            email: `mentor.stu.${ts}@softverra.test`,
            password: "Password@123!",
            role: "MENTOR",
            status: "active",
        });
        cleanupUsers.push(mentorUser._id.toString());
        const adminLogin = await reqJson(baseUrl, "POST", "/auth/login", undefined, {
            email: adminUser.email,
            password: "Password@123!",
        });
        assert_1.default.strictEqual(adminLogin.status, 200, "Admin login should succeed");
        const adminToken = adminLogin.data.data.accessToken;
        const mentorLogin = await reqJson(baseUrl, "POST", "/auth/login", undefined, {
            email: mentorUser.email,
            password: "Password@123!",
        });
        assert_1.default.strictEqual(mentorLogin.status, 200, "Mentor login should succeed");
        const mentorToken = mentorLogin.data.data.accessToken;
        // 2. Create Course & Batch
        console.log("🧪 2. Creating Course & Batch...");
        const courseRes = await reqJson(baseUrl, "POST", "/admin/students/courses", adminToken, {
            code: `TST-${ts}`,
            title: "Full-Stack Engineering Cohort",
            durationWeeks: 12,
            milestones: [{ key: "m1", title: "Module 1", order: 1, weight: 1 }],
        });
        assert_1.default.strictEqual(courseRes.status, 201, "Course creation should succeed");
        courseId = courseRes.data.data._id;
        const batchRes = await reqJson(baseUrl, "POST", "/admin/students/batches", adminToken, {
            code: `BAT-${ts}`,
            name: "Batch Alpha",
            courseId,
            mentorId: mentorUser._id.toString(),
            startDate: new Date().toISOString(),
        });
        assert_1.default.strictEqual(batchRes.status, 201, "Batch creation should succeed");
        batchId = batchRes.data.data._id;
        // 3. Admin creates Student A & tests duplicate prevention
        console.log("🧪 3. Creating Student A & verifying duplicate prevention...");
        const stuARes = await reqJson(baseUrl, "POST", "/admin/students", adminToken, {
            name: "Student Alpha",
            email: `stu.a.${ts}@softverra.test`,
            courseId,
            batchId,
            mentorId: mentorUser._id.toString(),
        });
        assert_1.default.strictEqual(stuARes.status, 201, "Student A creation should succeed");
        const stuA = stuARes.data.data;
        cleanupStudents.push(stuA._id);
        cleanupUsers.push(stuA.userId);
        (0, assert_1.default)(stuA.studentId.startsWith("NVX-STU-"), "Auto-generated studentId should have NVX-STU- prefix");
        const dupRes = await reqJson(baseUrl, "POST", "/admin/students", adminToken, {
            name: "Student Alpha Dup",
            email: `stu.a.${ts}@softverra.test`,
        });
        assert_1.default.strictEqual(dupRes.status, 409, "Duplicate student email must be rejected with 409");
        // 4. Activate Student A with single-use token
        console.log("🧪 4. Activating Student A via token...");
        const rawToken = crypto_1.default.randomBytes(32).toString("hex");
        const hash = crypto_1.default.createHash("sha256").update(rawToken).digest("hex");
        await user_model_js_1.User.findByIdAndUpdate(stuA.userId, {
            $set: { activationToken: hash, activationExpires: new Date(Date.now() + 3600_000) },
        });
        const actRes = await reqJson(baseUrl, "POST", "/auth/activate", undefined, {
            token: rawToken,
            password: "Student@1234!",
        });
        assert_1.default.strictEqual(actRes.status, 200, "Student activation should succeed");
        const stuAToken = actRes.data.data.accessToken;
        // Reusing the same token must fail
        const actReuse = await reqJson(baseUrl, "POST", "/auth/activate", undefined, {
            token: rawToken,
            password: "Student@1234!",
        });
        assert_1.default.strictEqual(actReuse.status, 400, "Single-use activation token must not work twice");
        // 5. Student A Dashboard & Progress
        console.log("🧪 5. Testing Student Dashboard...");
        const dashRes = await reqJson(baseUrl, "GET", "/student/dashboard", stuAToken);
        assert_1.default.strictEqual(dashRes.status, 200, "Student dashboard should return 200");
        assert_1.default.strictEqual(dashRes.data.data.student.studentId, stuA.studentId);
        // 6. Task Assignment -> Submission -> Revision -> Resubmission -> Approval
        console.log("🧪 6. Testing Task Assignment, Submission, Revision, Resubmission & Approval...");
        const taskRes = await reqJson(baseUrl, "POST", "/admin/students/tasks", adminToken, {
            title: "Build REST API",
            instructions: "Implement CRUD endpoints",
            batchId,
            assignToWholeBatch: true,
            deadline: new Date(Date.now() + 86400_000).toISOString(),
            maxMarks: 100,
        });
        assert_1.default.strictEqual(taskRes.status, 201, "Task creation should succeed");
        taskId = taskRes.data.data._id;
        const stuTasksRes = await reqJson(baseUrl, "GET", "/student/tasks", stuAToken);
        assert_1.default.strictEqual(stuTasksRes.status, 200);
        assert_1.default.strictEqual(stuTasksRes.data.data.length, 1);
        const assignmentId = stuTasksRes.data.data[0]._id;
        // Reject .exe upload
        const badFd = new FormData();
        badFd.append("comments", "Bad file test");
        badFd.append("files", new Blob([Buffer.from("MZtest")], { type: "application/octet-stream" }), "malware.exe");
        const badUpload = await fetch(`${baseUrl}/student/tasks/${assignmentId}/submit`, {
            method: "POST",
            headers: { Authorization: `Bearer ${stuAToken}` },
            body: badFd,
        });
        assert_1.default.strictEqual(badUpload.status, 400, "Disallowed .exe upload must be rejected");
        // Valid PDF submission (v1)
        const pdfFd = new FormData();
        pdfFd.append("comments", "Initial submission v1");
        pdfFd.append("files", new Blob([Buffer.from("%PDF-1.4\n%test")], { type: "application/pdf" }), "solution.pdf");
        const sub1 = await fetch(`${baseUrl}/student/tasks/${assignmentId}/submit`, {
            method: "POST",
            headers: { Authorization: `Bearer ${stuAToken}` },
            body: pdfFd,
        });
        assert_1.default.strictEqual(sub1.status, 201, "Valid PDF submission should succeed");
        // Mentor requests revision
        const revRes = await reqJson(baseUrl, "POST", `/mentor/tasks/assignments/${assignmentId}/evaluate`, mentorToken, { action: "Revision Required", remarks: "Add error handling" });
        assert_1.default.strictEqual(revRes.status, 200, "Mentor revision request should succeed");
        // Student resubmits (v2)
        const pdfFd2 = new FormData();
        pdfFd2.append("comments", "Resubmission v2");
        pdfFd2.append("files", new Blob([Buffer.from("%PDF-1.4\n%v2")], { type: "application/pdf" }), "solution-v2.pdf");
        const sub2 = await fetch(`${baseUrl}/student/tasks/${assignmentId}/submit`, {
            method: "POST",
            headers: { Authorization: `Bearer ${stuAToken}` },
            body: pdfFd2,
        });
        assert_1.default.strictEqual(sub2.status, 201, "Resubmission should succeed");
        // Verify v1 was NOT deleted
        const subCount = await task_submission_model_js_1.TaskSubmission.countDocuments({ assignmentId });
        assert_1.default.strictEqual(subCount, 2, "Previous submission versions must be preserved");
        // Mentor approves with marks
        const appRes = await reqJson(baseUrl, "POST", `/mentor/tasks/assignments/${assignmentId}/evaluate`, mentorToken, { action: "Approved", marks: 92, remarks: "Great work!" });
        assert_1.default.strictEqual(appRes.status, 200, "Mentor approval should succeed");
        // 7. Attendance & Correction Request
        console.log("🧪 7. Testing Attendance Marking & Correction Request...");
        const today = new Date().toISOString().slice(0, 10);
        const attRes = await reqJson(baseUrl, "POST", "/mentor/attendance/mark", mentorToken, {
            batchId,
            date: today,
            title: "Morning Standup",
            records: [{ studentId: stuA._id, status: "Absent" }],
        });
        assert_1.default.strictEqual(attRes.status, 200);
        const attRecordId = attRes.data.data.records[0]._id;
        const corrReq = await reqJson(baseUrl, "POST", "/student/attendance/correction-request", stuAToken, {
            attendanceRecordId: attRecordId,
            date: today,
            requestedStatus: "Present",
            reason: "Was present in session",
        });
        assert_1.default.strictEqual(corrReq.status, 201);
        const corrReview = await reqJson(baseUrl, "PATCH", `/mentor/attendance/correction-requests/${corrReq.data.data._id}`, mentorToken, { status: "approved", reviewNote: "Verified" });
        assert_1.default.strictEqual(corrReview.status, 200);
        // 8. Meetings & Learning Resources
        console.log("🧪 8. Testing Meetings & Learning Resources...");
        const mtgRes = await reqJson(baseUrl, "POST", "/admin/students/meetings", adminToken, {
            title: "Architecture Review",
            platform: "Google Meet",
            meetingUrl: "https://meet.google.com/abc-defg-hij",
            startTime: new Date(Date.now() + 3600_000).toISOString(),
            endTime: new Date(Date.now() + 7200_000).toISOString(),
            batchId,
        });
        assert_1.default.strictEqual(mtgRes.status, 201);
        meetingId = mtgRes.data.data._id;
        const stuMtg = await reqJson(baseUrl, "GET", "/student/meetings", stuAToken);
        assert_1.default.strictEqual(stuMtg.status, 200);
        assert_1.default.strictEqual(stuMtg.data.data.upcoming.length, 1);
        const resCreate = await reqJson(baseUrl, "POST", "/admin/students/resources", adminToken, {
            title: "Node.js Guide",
            type: "tutorial_url",
            externalUrl: "https://nodejs.org/en/docs",
            batchId,
        });
        assert_1.default.strictEqual(resCreate.status, 201);
        resourceId = resCreate.data.data._id;
        // 9. Support Tickets & IDOR Security Isolation
        console.log("🧪 9. Testing Support Tickets, IDOR Isolation, Suspension & RBAC...");
        const tktRes = await reqJson(baseUrl, "POST", "/student/tickets", stuAToken, {
            subject: "Need help with deployment",
            category: "Technical",
            description: "Getting 502 error",
        });
        assert_1.default.strictEqual(tktRes.status, 201);
        ticketId = tktRes.data.data._id;
        // Create Student B (unrelated) and verify Student B CANNOT access Student A's ticket or task
        const stuBRes = await reqJson(baseUrl, "POST", "/admin/students", adminToken, {
            name: "Student Beta",
            email: `stu.b.${ts}@softverra.test`,
        });
        const stuB = stuBRes.data.data;
        cleanupStudents.push(stuB._id);
        cleanupUsers.push(stuB.userId);
        const rawTokenB = crypto_1.default.randomBytes(32).toString("hex");
        await user_model_js_1.User.findByIdAndUpdate(stuB.userId, {
            $set: {
                activationToken: crypto_1.default.createHash("sha256").update(rawTokenB).digest("hex"),
                activationExpires: new Date(Date.now() + 3600_000),
            },
        });
        const actB = await reqJson(baseUrl, "POST", "/auth/activate", undefined, {
            token: rawTokenB,
            password: "Student@1234!",
        });
        const stuBToken = actB.data.data.accessToken;
        const idorTicket = await reqJson(baseUrl, "GET", `/student/tickets/${ticketId}`, stuBToken);
        assert_1.default.strictEqual(idorTicket.status, 404, "Student B must NOT access Student A's ticket");
        const idorTask = await reqJson(baseUrl, "GET", `/student/tasks/${assignmentId}`, stuBToken);
        assert_1.default.strictEqual(idorTask.status, 404, "Student B must NOT access Student A's task");
        // Mentor CANNOT access unrelated Student B or Super Admin settings
        const mentorUnrelated = await reqJson(baseUrl, "GET", `/mentor/${stuB._id}`, mentorToken);
        assert_1.default.strictEqual(mentorUnrelated.status, 403, "Mentor must NOT access unassigned student");
        const mentorSettings = await reqJson(baseUrl, "GET", "/admin/students/settings", mentorToken);
        assert_1.default.strictEqual(mentorSettings.status, 403, "Mentor must NOT access Super Admin settings");
        // Student cannot access Admin endpoints
        const stuAdmin = await reqJson(baseUrl, "GET", "/admin/students", stuAToken);
        assert_1.default.strictEqual(stuAdmin.status, 403, "Student must NOT access Admin endpoints");
        // Suspend Student A and verify immediate block
        const suspRes = await reqJson(baseUrl, "PATCH", `/admin/students/${stuA._id}/status`, adminToken, {
            status: "suspended",
            suspensionReason: "Policy check",
        });
        assert_1.default.strictEqual(suspRes.status, 200);
        const blockedDash = await reqJson(baseUrl, "GET", "/student/dashboard", stuAToken);
        assert_1.default.strictEqual(blockedDash.status, 403, "Suspended student must be blocked immediately");
        // Certificates integration endpoint
        await reqJson(baseUrl, "PATCH", `/admin/students/${stuA._id}/status`, adminToken, { status: "active" });
        const certRes = await reqJson(baseUrl, "GET", "/student/certificates", stuAToken);
        assert_1.default.strictEqual(certRes.status, 200);
        console.log("✅ ALL 22+ STUDENT PORTAL INTEGRATION & SECURITY TESTS PASSED!");
    }
    finally {
        console.log("🧹 Cleaning up test fixtures...");
        await Promise.all([
            user_model_js_1.User.deleteMany({ _id: { $in: cleanupUsers } }),
            student_model_js_1.Student.deleteMany({ _id: { $in: cleanupStudents } }),
            student_invitation_model_js_1.StudentInvitation.deleteMany({ studentId: { $in: cleanupStudents } }),
            student_enrollment_model_js_1.StudentEnrollment.deleteMany({ studentId: { $in: cleanupStudents } }),
            student_course_model_js_1.StudentCourse.deleteMany({ _id: courseId }),
            student_batch_model_js_1.StudentBatch.deleteMany({ _id: batchId }),
            student_task_model_js_1.StudentTask.deleteMany({ _id: taskId }),
            task_assignment_model_js_1.TaskAssignment.deleteMany({ studentId: { $in: cleanupStudents } }),
            task_submission_model_js_1.TaskSubmission.deleteMany({ studentId: { $in: cleanupStudents } }),
            task_feedback_model_js_1.TaskFeedback.deleteMany({ studentId: { $in: cleanupStudents } }),
            attendance_session_model_js_1.AttendanceSession.deleteMany({ batchId }),
            attendance_record_model_js_1.AttendanceRecord.deleteMany({ studentId: { $in: cleanupStudents } }),
            attendance_correction_request_model_js_1.AttendanceCorrectionRequest.deleteMany({ studentId: { $in: cleanupStudents } }),
            online_meeting_model_js_1.OnlineMeeting.deleteMany({ _id: meetingId }),
            learning_resource_model_js_1.LearningResource.deleteMany({ _id: resourceId }),
            student_support_ticket_model_js_1.StudentSupportTicket.deleteMany({ _id: ticketId }),
            student_ticket_message_model_js_1.StudentTicketMessage.deleteMany({ ticketId }),
            student_notification_model_js_1.StudentNotification.deleteMany({ studentId: { $in: cleanupStudents } }),
            student_audit_log_model_js_1.StudentAuditLog.deleteMany({ studentId: { $in: cleanupStudents } }),
        ]).catch(() => { });
        server.close();
        process.exit(0);
    }
}
runTests().catch((err) => {
    console.error("❌ Student Portal tests failed:", err);
    process.exit(1);
});
