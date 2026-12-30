import { Router } from "express";
import { authenticateJWT, authorizeRoles, requirePermission } from "../middleware/auth.middleware.js";
import { getMyPortalAccess } from "../controllers/access.controller.js";

const router = Router();

// Middleware ensuring all employee endpoints require JWT and Employee/Admin role
router.use(authenticateJWT);
router.use(
  authorizeRoles(
    "SUPER_ADMIN",
    "ADMIN",
    "MANAGER",
    "DEVELOPER",
    "DESIGNER",
    "QA_ENGINEER",
    "HR",
    "SALES",
    "MARKETING",
    "FINANCE",
    "EMPLOYEE"
  )
);

// Dynamic Live Access & Sidebar Navigation Endpoint
router.get("/access/me", getMyPortalAccess);

import { Employee } from "../models/employee.model.js";
import { Project } from "../models/project.model.js";
import { Task } from "../models/task.model.js";
import { Meeting } from "../models/meeting.model.js";
import { Notification } from "../models/notification.model.js";

// Scoped Employee Endpoints (Strictly filtered by authenticated user ID + explicit permission)
router.get("/my/projects", requirePermission("projects.view"), async (req: any, res) => {
  try {
    const employee = await Employee.findOne({ userId: req.user.userId });
    if (!employee) {
      return res.json({ success: true, projects: [] });
    }
    const projects = await Project.find({ _id: { $in: employee.assignedProjects || [] } }).populate("clientId", "companyName ownerName email name company");
    return res.json({ success: true, projects });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to fetch projects" });
  }
});

router.get("/my/tasks", requirePermission("tasks.view"), async (req: any, res) => {
  try {
    const tasks = await Task.find({ assignedTo: req.user.userId }).populate("projectId", "title");
    return res.json({ success: true, tasks });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to fetch tasks" });
  }
});

// --- MEETINGS: Shows meetings where this employee is invited ---
router.get("/my/meetings", requirePermission("meetings.view"), async (req: any, res) => {
  try {
    const employee = await Employee.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email }],
    });

    const candidateIds: any[] = [req.user.userId];
    if (employee) {
      candidateIds.push(employee._id);
      if (employee.userId) candidateIds.push(employee.userId);
    }

    const meetings = await Meeting.find({
      $or: [
        { invitedEmployees: { $in: candidateIds } },
        { organizerEmail: req.user.email },
      ],
      status: { $ne: "cancelled" },
    })
      .populate("invitedEmployees", "name email role")
      .sort({ meetingDate: 1 });

    return res.json({ success: true, meetings });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to fetch meetings" });
  }
});

// --- IN-APP NOTIFICATIONS ---
router.get("/my/notifications", async (req: any, res) => {
  try {
    const notifications = await Notification.find({ recipientId: req.user.userId })
      .sort({ createdAt: -1 })
      .limit(20);
    return res.json({ success: true, notifications });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to fetch notifications" });
  }
});

// Mark a notification as read
router.patch("/my/notifications/:id/read", async (req: any, res) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user.userId },
      { isRead: true }
    );
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to update notification" });
  }
});

// Helper to ensure Employee document exists for the logged in user
import { Attendance } from "../models/attendance.model.js";
import { User } from "../models/user.model.js";
import { getIO } from "../socket/index.js";

async function getOrCreateEmployee(user: any) {
  let emp = await Employee.findOne({ userId: user.userId });
  if (!emp && user.email) {
    emp = await Employee.findOne({ email: user.email.toLowerCase() });
  }
  if (!emp) {
    const userDoc: any = await User.findById(user.userId);
    const code = `EMP-${Math.floor(1000 + Math.random() * 9000)}`;
    emp = await Employee.create({
      userId: user.userId,
      employeeId: code,
      name: userDoc?.name || user.name || "Softverra Employee",
      email: (userDoc?.email || user.email || `employee-${Date.now()}@softverra.tech`).toLowerCase(),
      department: userDoc?.department || "Engineering",
      role: userDoc?.role || "EMPLOYEE",
      designation: userDoc?.jobTitle || "Software Engineer",
      employmentType: "FULL_TIME",
      status: "active",
    });
  } else if (!emp.userId) {
    emp.userId = user.userId;
    await emp.save();
  }
  return emp;
}

router.get("/my/timesheets", requirePermission("attendance.view"), async (req: any, res) => {
  try {
    const employee = await getOrCreateEmployee(req.user);
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(diff);
    startOfWeek.setHours(0, 0, 0, 0);

    const records = await Attendance.find({
      employeeId: employee._id,
      date: { $gte: startOfWeek }
    });

    let totalMinutes = 0;
    for (const rec of records) {
      totalMinutes += (rec.totalWorkingMinutes || 0);
    }
    const totalHoursThisWeek = parseFloat((totalMinutes / 60).toFixed(1));

    return res.json({
      success: true,
      user: req.user,
      totalHoursThisWeek,
      billableHours: totalHoursThisWeek,
      nonBillableHours: 0
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to calculate timesheets" });
  }
});

// GET /api/v1/employee/my/attendance - Fetch today status and history
router.get("/my/attendance", requirePermission("attendance.view"), async (req: any, res) => {
  try {
    const employee = await getOrCreateEmployee(req.user);
    
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const todayRecord = await Attendance.findOne({
      employeeId: employee._id,
      date: { $gte: startOfToday, $lte: endOfToday }
    });

    const history = await Attendance.find({
      employeeId: employee._id
    }).sort({ date: -1 }).limit(30);

    const clockedIn = !!(todayRecord && todayRecord.checkIn && !todayRecord.checkOut);

    return res.json({
      success: true,
      employee,
      todayRecord,
      clockedIn,
      history
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to fetch attendance" });
  }
});

// POST /api/v1/employee/my/check-in - Clock In
router.post("/my/check-in", requirePermission("attendance.create", "attendance.view"), async (req: any, res) => {
  try {
    const employee = await getOrCreateEmployee(req.user);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    let todayRecord = await Attendance.findOne({
      employeeId: employee._id,
      date: { $gte: startOfToday, $lte: endOfToday }
    });

    if (todayRecord && todayRecord.checkIn && !todayRecord.checkOut) {
      return res.status(400).json({ success: false, message: "You are already clocked in for today's shift." });
    }

    const now = new Date();
    const isLate = now.getHours() >= 10;

    if (todayRecord) {
      todayRecord.checkIn = now;
      todayRecord.checkOut = undefined;
      todayRecord.status = isLate ? "late" : "present";
      await todayRecord.save();
    } else {
      todayRecord = await Attendance.create({
        employeeId: employee._id,
        date: startOfToday,
        checkIn: now,
        status: isLate ? "late" : "present"
      });
    }

    try {
      getIO().to("admin_room").to(`user_${req.user.userId}`).emit("dashboard_update");
    } catch {}

    return res.json({
      success: true,
      message: "Successfully clocked in for today's shift.",
      attendance: todayRecord
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to check in" });
  }
});

// POST /api/v1/employee/my/check-out - Clock Out
router.post("/my/check-out", requirePermission("attendance.create", "attendance.view"), async (req: any, res) => {
  try {
    const employee = await getOrCreateEmployee(req.user);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    let todayRecord = await Attendance.findOne({
      employeeId: employee._id,
      date: { $gte: startOfToday, $lte: endOfToday }
    });

    const now = new Date();

    if (!todayRecord) {
      const defaultCheckIn = new Date();
      defaultCheckIn.setHours(9, 0, 0, 0);
      const totalMinutes = Math.max(0, Math.round((now.getTime() - defaultCheckIn.getTime()) / 60000));

      todayRecord = await Attendance.create({
        employeeId: employee._id,
        date: startOfToday,
        checkIn: defaultCheckIn,
        checkOut: now,
        totalWorkingMinutes: totalMinutes,
        status: "present"
      });
    } else {
      todayRecord.checkOut = now;
      const checkInMs = new Date(todayRecord.checkIn).getTime();
      const totalMinutes = Math.max(0, Math.round((now.getTime() - checkInMs) / 60000));
      todayRecord.totalWorkingMinutes = totalMinutes;
      await todayRecord.save();
    }

    try {
      getIO().to("admin_room").to(`user_${req.user.userId}`).emit("dashboard_update");
    } catch {}

    return res.json({
      success: true,
      message: "Successfully clocked out. Today's shift hours have been logged.",
      attendance: todayRecord
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to check out" });
  }
});

import { LeaveRequest } from "../models/leave-request.model.js";

// GET /api/v1/employee/my/leave-requests
router.get("/my/leave-requests", requirePermission("leave.view"), async (req: any, res) => {
  try {
    const employee = await getOrCreateEmployee(req.user);
    const requests = await LeaveRequest.find({ employeeId: employee._id })
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 });

    return res.json({ success: true, requests });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to fetch leave requests" });
  }
});

// POST /api/v1/employee/my/leave-requests
router.post("/my/leave-requests", requirePermission("leave.create"), async (req: any, res) => {
  try {
    const employee = await getOrCreateEmployee(req.user);
    const { type, startDate, endDate, reason } = req.body;

    if (!type || !startDate || !endDate || !reason) {
      return res.status(400).json({ success: false, message: "Type, start date, end date, and reason are required." });
    }

    const leaveTypeLower = (type || "casual").toLowerCase();

    const leave = await LeaveRequest.create({
      employeeId: employee._id,
      type: leaveTypeLower,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      reason,
      status: "pending"
    });

    try {
      getIO().to("admin_room").to(`user_${req.user.userId}`).emit("dashboard_update");
    } catch {}

    return res.status(201).json({
      success: true,
      message: "Leave request submitted successfully. Awaiting admin approval.",
      request: leave
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to submit leave request" });
  }
});

import { Ticket } from "../models/ticket.model.js";
import { Media } from "../models/media.model.js";

// GET /api/v1/employee/my/files
router.get("/my/files", requirePermission("files.view"), async (req: any, res) => {
  try {
    const files = await Media.find({
      $or: [
        { uploadedBy: req.user.userId },
        { folder: "deliverables" },
        { folder: "projects" }
      ]
    }).sort({ createdAt: -1 });

    return res.json({ success: true, files });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to fetch files" });
  }
});

// GET /api/v1/employee/my/tickets
router.get("/my/tickets", requirePermission("support.view"), async (req: any, res) => {
  try {
    const tickets = await Ticket.find({
      $or: [
        { submittedByUserId: req.user.userId },
        { assignedTo: req.user.userId }
      ]
    }).sort({ createdAt: -1 });

    return res.json({ success: true, tickets });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to fetch tickets" });
  }
});

// POST /api/v1/employee/my/tickets
router.post("/my/tickets", requirePermission("support.edit", "support.view"), async (req: any, res) => {
  try {
    const { subject, category, priority, description } = req.body;
    if (!subject || !description) {
      return res.status(400).json({ success: false, message: "Subject and description are required." });
    }

    const ticketNumber = `IT-${Date.now().toString().slice(-6)}`;
    const ticket = await Ticket.create({
      ticketNumber,
      submittedByUserId: req.user.userId,
      subject,
      category: (category || "technical").toLowerCase(),
      priority: (priority || "medium").toLowerCase(),
      description,
      status: "open"
    });

    try {
      getIO().to("admin_room").to(`user_${req.user.userId}`).emit("dashboard_update");
    } catch {}

    return res.status(201).json({
      success: true,
      message: "Internal support ticket submitted successfully.",
      ticket
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to submit ticket" });
  }
});

export default router;

