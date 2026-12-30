import { Router } from "express";
import {
  getAdminDashboardMetrics,
  getAllUsers,
  updateUser,
  deleteUser,
  getAllLeads,
  updateLeadStatus,
  deleteLead,
  sendLeadMeetingLink,
  getAllClients,
  createClient,
  updateClient,
  getClientById,
  deleteClient,
  getAllEmployees,
  createEmployee,
  updateEmployee,
  getEmployeeById,
  deleteEmployee,
  getAllDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getAllAttendance,
  createAttendance,
  updateAttendance,
  deleteAttendance,
  getAllLeaveRequests,
  createLeaveRequest,
  updateLeaveRequest,
  deleteLeaveRequest,
  getAllTasks,
  createTask,
  updateTask,
  deleteTask,
  getAllProjects,
  createProject,
  updateProject,
  deleteProject,
  getAllMilestones,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  getAllInvoices,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  getAllPayments,
  createPayment,
  updatePayment,
  deletePayment,
  getAllProposals,
  createProposal,
  updateProposal,
  deleteProposal,
  getAllContracts,
  createContract,
  updateContract,
  deleteContract,
  getAllMessages,
  updateMessageStatus,
  deleteMessage,
  getAllMeetings,
  createMeeting,
  updateMeeting,
  deleteMeeting,
  getAllTickets,
  updateTicket,
  deleteTicket,
  uploadMediaImage,
  getAuditLogs,
  getPermissions,
  getRoles,
  createRole,
  updateRole,
  deleteRole,
  getAllServices,
  createService,
  updateService,
  deleteService,
  getAllMedia,
  deleteMedia,
  downloadMedia,
  getAllCareers,
  createCareer,
  updateCareer,
  deleteCareer,
  getAdminAnalyticsData,
  getAdminReportsData,
  getAdminSiteSettings,
  updateAdminSiteSettings,
} from "../controllers/admin.controller.js";
import {
  getDynamicPermissionResources,
  getEmployeeAccess,
  updateEmployeeAccess,
  resetEmployeeAccess,
  updateEmployeeAccountStatus,
  getEmployeeAccessHistory,
} from "../controllers/access.controller.js";
import { upload } from "../config/cloudinary.js";
import { getAdminBlogs, updateBlog, deleteBlog, createBlog as createAdminBlog } from "../controllers/admin-blog.controller.js";
import { getAdminPortfolio, createPortfolioItem, updatePortfolioItem, deletePortfolioItem } from "../controllers/admin-portfolio.controller.js";
import { getAdminCaseStudies, createCaseStudy, updateCaseStudy, deleteCaseStudy } from "../controllers/case-study.controller.js";
import {
  getAdminPricing,
  createPricingPlan,
  updatePricingPlan,
  deletePricingPlan,
  reorderPricingPlans,
  getCurrencies,
  createCurrency,
  updateCurrency,
  deleteCurrency,
  exportMasterExcel,
  getMasterDataSnapshot,
  restoreEmergencyBackup,
} from "../controllers/pricing.controller.js";
import { getAdminIncomeOverview } from "../controllers/admin-income.controller.js";
import { Notification } from "../models/notification.model.js";
import { internshipOfferAdminRouter } from "./internship-offer.routes.js";
import {
  verifyJWT,
  requirePermission,
  requireRoleOrPermission,
  requireSuperAdmin,
} from "../middleware/auth.middleware.js";
import mongoose from "mongoose";
import { validate } from "../middleware/validate.middleware.js";
import {
  updateEmployeeAccessSchema,
  updateEmployeeStatusSchema,
} from "../validations/access.validation.js";
import recruitmentAdminRoutes from "./recruitment-admin.routes.js";
import careerAssistanceAdminRoutes from "./career-assistance-admin.routes.js";
import certificateAdminRoutes from "./certificate-admin.routes.js";

const router = Router();

// All admin API routes require verified JWT + live DB status/permission resolution
router.use(verifyJWT);

// ==================== DYNAMIC ACCESS & PERMISSION MANAGEMENT (SUPER ADMIN ONLY) ====================
router.get("/access/resources", requireSuperAdmin, getDynamicPermissionResources);
router.get("/employees/:id/access", requireSuperAdmin, getEmployeeAccess);
router.put(
  "/employees/:id/access",
  requireSuperAdmin,
  validate(updateEmployeeAccessSchema),
  updateEmployeeAccess
);
router.post("/employees/:id/access/reset", requireSuperAdmin, resetEmployeeAccess);
router.patch(
  "/employees/:id/status",
  requireSuperAdmin,
  validate(updateEmployeeStatusSchema),
  updateEmployeeAccountStatus
);
router.get("/employees/:id/access-history", requireSuperAdmin, getEmployeeAccessHistory);

// Media Image Upload Endpoint
router.post("/upload", requirePermission("media.upload", "files.upload"), upload.single("image"), uploadMediaImage);

// Blogs Management
router.get("/blogs", requirePermission("blog.view"), getAdminBlogs);
router.post("/blogs", requirePermission("blog.create"), createAdminBlog);
router.patch("/blogs/:id", requirePermission("blog.edit", "blog.publish"), updateBlog);
router.delete("/blogs/:id", requirePermission("blog.delete"), deleteBlog);

// Portfolio Management
router.get("/portfolio", requirePermission("portfolio.view"), getAdminPortfolio);
router.post("/portfolio", requirePermission("portfolio.create"), createPortfolioItem);
router.patch("/portfolio/:id", requirePermission("portfolio.edit"), updatePortfolioItem);
router.delete("/portfolio/:id", requirePermission("portfolio.delete"), deletePortfolioItem);

// Case Studies Management
router.get("/case-studies", requirePermission("case_studies.view"), getAdminCaseStudies);
router.post("/case-studies", requirePermission("case_studies.create"), createCaseStudy);
router.patch("/case-studies/:id", requirePermission("case_studies.edit"), updateCaseStudy);
router.delete("/case-studies/:id", requirePermission("case_studies.delete"), deleteCaseStudy);

// Dashboard Metrics
router.get("/metrics", requirePermission("dashboard.view", "analytics.view"), getAdminDashboardMetrics);

// Users Management (Super Admin Only - prevents privilege escalation)
router.get("/users", requireSuperAdmin, getAllUsers);
router.patch("/users/:id", requireSuperAdmin, updateUser);
router.delete("/users/:id", requireSuperAdmin, deleteUser);

// Leads Management
router.get("/leads", requirePermission("leads.view"), getAllLeads);
router.patch("/leads/:id", requirePermission("leads.edit"), updateLeadStatus);
router.post("/leads/:id/send-meeting", requirePermission("leads.send_meeting"), sendLeadMeetingLink);
router.delete("/leads/:id", requirePermission("leads.delete"), deleteLead);

// Clients CRM Management
router.get("/clients", requirePermission("clients.view"), getAllClients);
router.post("/clients", requirePermission("clients.create"), createClient);
router.patch("/clients/:id", requirePermission("clients.edit"), updateClient);
router.get("/clients/:id", requirePermission("clients.view"), getClientById);
router.delete("/clients/:id", requirePermission("clients.delete"), deleteClient);

// Employees Management
router.get("/employees", requirePermission("employees.view"), getAllEmployees);
router.get("/employees/:id", requirePermission("employees.view"), getEmployeeById);
router.post("/employees", requirePermission("employees.create"), createEmployee);
router.patch("/employees/:id", requirePermission("employees.edit"), updateEmployee);
router.delete("/employees/:id", requirePermission("employees.delete"), deleteEmployee);

// Departments Management
router.get("/departments", requirePermission("departments.view"), getAllDepartments);
router.post("/departments", requirePermission("departments.create"), createDepartment);
router.patch("/departments/:id", requirePermission("departments.edit"), updateDepartment);
router.delete("/departments/:id", requirePermission("departments.delete"), deleteDepartment);

// Attendance Management
router.get("/attendance", requirePermission("attendance.view"), getAllAttendance);
router.post("/attendance", requirePermission("attendance.create"), createAttendance);
router.patch("/attendance/:id", requirePermission("attendance.edit"), updateAttendance);
router.delete("/attendance/:id", requirePermission("attendance.delete"), deleteAttendance);

// Leave Requests Management
router.get("/leave", requirePermission("leave.view"), getAllLeaveRequests);
router.post("/leave", requirePermission("leave.create"), createLeaveRequest);
router.patch("/leave/:id", requirePermission("leave.approve"), updateLeaveRequest);
router.delete("/leave/:id", requirePermission("leave.delete"), deleteLeaveRequest);

// Task Management
router.get("/tasks", requirePermission("tasks.view"), getAllTasks);
router.post("/tasks", requirePermission("tasks.create"), createTask);
router.patch("/tasks/:id", requirePermission("tasks.edit", "tasks.update_status", "tasks.assign"), updateTask);
router.delete("/tasks/:id", requirePermission("tasks.delete"), deleteTask);

// Project Management
router.get("/projects", requirePermission("projects.view"), getAllProjects);
router.post("/projects", requirePermission("projects.create"), createProject);
router.patch("/projects/:id", requirePermission("projects.edit", "projects.update_status", "projects.assign"), updateProject);
router.delete("/projects/:id", requirePermission("projects.delete"), deleteProject);

// Milestone Management
router.get("/milestones", requirePermission("milestones.view"), getAllMilestones);
router.post("/milestones", requirePermission("milestones.create"), createMilestone);
router.patch("/milestones/:id", requirePermission("milestones.edit"), updateMilestone);
router.delete("/milestones/:id", requirePermission("milestones.delete"), deleteMilestone);

// Invoice Management
router.get("/invoices", requirePermission("invoices.view"), getAllInvoices);
router.post("/invoices", requirePermission("invoices.create"), createInvoice);
router.patch("/invoices/:id", requirePermission("invoices.edit"), updateInvoice);
router.delete("/invoices/:id", requirePermission("invoices.delete"), deleteInvoice);

// Payment Management
router.get("/payments", requirePermission("payments.view"), getAllPayments);
router.post("/payments", requirePermission("payments.create"), createPayment);
router.patch("/payments/:id", requirePermission("payments.edit"), updatePayment);
router.delete("/payments/:id", requirePermission("payments.delete"), deletePayment);

// Proposal Management
router.get("/proposals", requirePermission("proposals.view"), getAllProposals);
router.post("/proposals", requirePermission("proposals.create"), createProposal);
router.patch("/proposals/:id", requirePermission("proposals.edit"), updateProposal);
router.delete("/proposals/:id", requirePermission("proposals.delete"), deleteProposal);

// Contract Management
router.get("/contracts", requirePermission("contracts.view"), getAllContracts);
router.post("/contracts", requirePermission("contracts.create"), createContract);
router.patch("/contracts/:id", requirePermission("contracts.edit"), updateContract);
router.delete("/contracts/:id", requirePermission("contracts.delete"), deleteContract);

// Message Management
router.get("/messages", requirePermission("messages.view"), getAllMessages);
router.patch("/messages/:id", requirePermission("messages.reply"), updateMessageStatus);
router.delete("/messages/:id", requirePermission("messages.delete"), deleteMessage);

// Meeting Management
router.get("/meetings", requirePermission("meetings.view"), getAllMeetings);
router.post("/meetings", requirePermission("meetings.create"), createMeeting);
router.patch("/meetings/:id", requirePermission("meetings.edit"), updateMeeting);
router.delete("/meetings/:id", requirePermission("meetings.delete"), deleteMeeting);

// Ticket Management
router.get("/tickets", requirePermission("support.view"), getAllTickets);
router.patch("/tickets/:id", requirePermission("support.edit"), updateTicket);
router.delete("/tickets/:id", requirePermission("support.delete"), deleteTicket);

// Audit Logs (Super Admin Only)
router.get("/audit-logs", requireSuperAdmin, getAuditLogs);

// Permissions (Super Admin Only)
router.get("/permissions", requireSuperAdmin, getPermissions);

// Roles (Super Admin Only)
router.get("/roles", requireSuperAdmin, getRoles);
router.post("/roles", requireSuperAdmin, createRole);
router.patch("/roles/:id", requireSuperAdmin, updateRole);
router.delete("/roles/:id", requireSuperAdmin, deleteRole);

// Services Management
router.get("/services", requirePermission("services.view"), getAllServices);
router.post("/services", requirePermission("services.create"), createService);
router.patch("/services/:id", requirePermission("services.edit"), updateService);
router.delete("/services/:id", requirePermission("services.delete"), deleteService);

// Media & Files Management
router.get("/media", requirePermission("media.view", "files.view"), getAllMedia);
router.get("/media/:id/download", requirePermission("media.download", "files.download"), downloadMedia);
router.delete("/media/:id", requirePermission("media.delete", "files.delete"), deleteMedia);

// Careers Management
router.get("/careers", requirePermission("recruitment.view"), getAllCareers);
router.post("/careers", requirePermission("recruitment.create"), createCareer);
router.patch("/careers/:id", requirePermission("recruitment.edit"), updateCareer);
router.delete("/careers/:id", requirePermission("recruitment.delete"), deleteCareer);

// Dynamic Recruitment Management System (per-route permissions enforced inside router)
router.use("/recruitment", recruitmentAdminRoutes);

// Career Assistance Management System (per-route permissions enforced inside router)
router.use("/career-assistance", careerAssistanceAdminRoutes);

// Certificate Generation & Management System (per-route permissions enforced inside router)
router.use("/certificates", certificateAdminRoutes);

// Internship Offer Letters & Configuration
router.use("/internship-offers", internshipOfferAdminRouter);

// Unified Admin Income Overview (Client Payments + Certificates + Career Guidance + Student Fees)
router.get(
  "/income-overview",
  requirePermission("payments.view", "dashboard.view_analytics", "certificates.payment.view"),
  getAdminIncomeOverview
);

// Analytics & Reports
router.get("/analytics", requirePermission("analytics.view"), getAdminAnalyticsData);
router.get("/reports", requirePermission("reports.view"), getAdminReportsData);

// Dynamic Pricing Management
router.get("/pricing", requirePermission("pricing.view"), getAdminPricing);
router.post("/pricing", requirePermission("pricing.create"), createPricingPlan);
router.patch("/pricing/:id", requirePermission("pricing.edit"), updatePricingPlan);
router.delete("/pricing/:id", requirePermission("pricing.delete"), deletePricingPlan);
router.post("/pricing/reorder", requirePermission("pricing.edit"), reorderPricingPlans);

// Currency Management
router.get("/currencies", requirePermission("pricing.view"), getCurrencies);
router.post("/currencies", requirePermission("pricing.create"), createCurrency);
router.patch("/currencies/:id", requirePermission("pricing.edit"), updateCurrency);
router.delete("/currencies/:id", requirePermission("pricing.delete"), deleteCurrency);

// Master Data Export & Emergency Backups (Super Admin Only)
router.get("/export/excel", requireSuperAdmin, exportMasterExcel);
router.get("/backup/snapshot", requireSuperAdmin, getMasterDataSnapshot);
router.post("/backup/restore", requireSuperAdmin, restoreEmergencyBackup);

// Global Site Settings CMS (Super Admin Only)
router.get("/settings", requireSuperAdmin, getAdminSiteSettings);
router.put("/settings", requireSuperAdmin, updateAdminSiteSettings);

// Admin Real-Time In-App Notifications (scoped strictly to the authenticated user & authorized admin/staff)
router.get(
  "/notifications",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN"], ["dashboard.view"]),
  async (req: any, res) => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
      }
      const notifications = await Notification.find({ recipientId: userId })
        .sort({ createdAt: -1 })
        .limit(25)
        .lean();
      const unreadCount = await Notification.countDocuments({
        recipientId: userId,
        isRead: false,
      });
      return res.json({
        success: true,
        data: { notifications, unreadCount },
      });
    } catch (error: any) {
      return res
        .status(500)
        .json({ success: false, message: error.message || "Failed to fetch notifications" });
    }
  }
);

router.patch(
  "/notifications/read-all",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN"], ["dashboard.view"]),
  async (req: any, res) => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
      }
      await Notification.updateMany(
        { recipientId: userId, isRead: false },
        { $set: { isRead: true } }
      );
      return res.json({ success: true });
    } catch (error: any) {
      return res
        .status(500)
        .json({ success: false, message: error.message || "Failed to mark notifications as read" });
    }
  }
);

router.patch(
  "/notifications/:id/read",
  requireRoleOrPermission(["SUPER_ADMIN", "ADMIN"], ["dashboard.view"]),
  async (req: any, res) => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
      }
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: "Invalid notification ID" });
      }
      const updated = await Notification.findOneAndUpdate(
        { _id: req.params.id, recipientId: userId },
        { $set: { isRead: true } },
        { new: true }
      );
      if (!updated) {
        return res.status(404).json({ success: false, message: "Notification not found" });
      }
      return res.json({ success: true });
    } catch (error: any) {
      return res
        .status(500)
        .json({ success: false, message: error.message || "Failed to update notification" });
    }
  }
);

export default router;
