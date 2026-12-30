"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const admin_controller_js_1 = require("../controllers/admin.controller.js");
const access_controller_js_1 = require("../controllers/access.controller.js");
const cloudinary_js_1 = require("../config/cloudinary.js");
const admin_blog_controller_js_1 = require("../controllers/admin-blog.controller.js");
const admin_portfolio_controller_js_1 = require("../controllers/admin-portfolio.controller.js");
const case_study_controller_js_1 = require("../controllers/case-study.controller.js");
const pricing_controller_js_1 = require("../controllers/pricing.controller.js");
const admin_income_controller_js_1 = require("../controllers/admin-income.controller.js");
const notification_model_js_1 = require("../models/notification.model.js");
const internship_offer_routes_js_1 = require("./internship-offer.routes.js");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const mongoose_1 = __importDefault(require("mongoose"));
const validate_middleware_js_1 = require("../middleware/validate.middleware.js");
const access_validation_js_1 = require("../validations/access.validation.js");
const recruitment_admin_routes_js_1 = __importDefault(require("./recruitment-admin.routes.js"));
const career_assistance_admin_routes_js_1 = __importDefault(require("./career-assistance-admin.routes.js"));
const certificate_admin_routes_js_1 = __importDefault(require("./certificate-admin.routes.js"));
const router = (0, express_1.Router)();
// All admin API routes require verified JWT + live DB status/permission resolution
router.use(auth_middleware_js_1.verifyJWT);
// ==================== DYNAMIC ACCESS & PERMISSION MANAGEMENT (SUPER ADMIN ONLY) ====================
router.get("/access/resources", auth_middleware_js_1.requireSuperAdmin, access_controller_js_1.getDynamicPermissionResources);
router.get("/employees/:id/access", auth_middleware_js_1.requireSuperAdmin, access_controller_js_1.getEmployeeAccess);
router.put("/employees/:id/access", auth_middleware_js_1.requireSuperAdmin, (0, validate_middleware_js_1.validate)(access_validation_js_1.updateEmployeeAccessSchema), access_controller_js_1.updateEmployeeAccess);
router.post("/employees/:id/access/reset", auth_middleware_js_1.requireSuperAdmin, access_controller_js_1.resetEmployeeAccess);
router.patch("/employees/:id/status", auth_middleware_js_1.requireSuperAdmin, (0, validate_middleware_js_1.validate)(access_validation_js_1.updateEmployeeStatusSchema), access_controller_js_1.updateEmployeeAccountStatus);
router.get("/employees/:id/access-history", auth_middleware_js_1.requireSuperAdmin, access_controller_js_1.getEmployeeAccessHistory);
// Media Image Upload Endpoint
router.post("/upload", (0, auth_middleware_js_1.requirePermission)("media.upload", "files.upload"), cloudinary_js_1.upload.single("image"), admin_controller_js_1.uploadMediaImage);
// Blogs Management
router.get("/blogs", (0, auth_middleware_js_1.requirePermission)("blog.view"), admin_blog_controller_js_1.getAdminBlogs);
router.post("/blogs", (0, auth_middleware_js_1.requirePermission)("blog.create"), admin_blog_controller_js_1.createBlog);
router.patch("/blogs/:id", (0, auth_middleware_js_1.requirePermission)("blog.edit", "blog.publish"), admin_blog_controller_js_1.updateBlog);
router.delete("/blogs/:id", (0, auth_middleware_js_1.requirePermission)("blog.delete"), admin_blog_controller_js_1.deleteBlog);
// Portfolio Management
router.get("/portfolio", (0, auth_middleware_js_1.requirePermission)("portfolio.view"), admin_portfolio_controller_js_1.getAdminPortfolio);
router.post("/portfolio", (0, auth_middleware_js_1.requirePermission)("portfolio.create"), admin_portfolio_controller_js_1.createPortfolioItem);
router.patch("/portfolio/:id", (0, auth_middleware_js_1.requirePermission)("portfolio.edit"), admin_portfolio_controller_js_1.updatePortfolioItem);
router.delete("/portfolio/:id", (0, auth_middleware_js_1.requirePermission)("portfolio.delete"), admin_portfolio_controller_js_1.deletePortfolioItem);
// Case Studies Management
router.get("/case-studies", (0, auth_middleware_js_1.requirePermission)("case_studies.view"), case_study_controller_js_1.getAdminCaseStudies);
router.post("/case-studies", (0, auth_middleware_js_1.requirePermission)("case_studies.create"), case_study_controller_js_1.createCaseStudy);
router.patch("/case-studies/:id", (0, auth_middleware_js_1.requirePermission)("case_studies.edit"), case_study_controller_js_1.updateCaseStudy);
router.delete("/case-studies/:id", (0, auth_middleware_js_1.requirePermission)("case_studies.delete"), case_study_controller_js_1.deleteCaseStudy);
// Dashboard Metrics
router.get("/metrics", (0, auth_middleware_js_1.requirePermission)("dashboard.view", "analytics.view"), admin_controller_js_1.getAdminDashboardMetrics);
// Users Management (Super Admin Only - prevents privilege escalation)
router.get("/users", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.getAllUsers);
router.patch("/users/:id", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.updateUser);
router.delete("/users/:id", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.deleteUser);
// Leads Management
router.get("/leads", (0, auth_middleware_js_1.requirePermission)("leads.view"), admin_controller_js_1.getAllLeads);
router.patch("/leads/:id", (0, auth_middleware_js_1.requirePermission)("leads.edit"), admin_controller_js_1.updateLeadStatus);
router.post("/leads/:id/send-meeting", (0, auth_middleware_js_1.requirePermission)("leads.send_meeting"), admin_controller_js_1.sendLeadMeetingLink);
router.delete("/leads/:id", (0, auth_middleware_js_1.requirePermission)("leads.delete"), admin_controller_js_1.deleteLead);
// Clients CRM Management
router.get("/clients", (0, auth_middleware_js_1.requirePermission)("clients.view"), admin_controller_js_1.getAllClients);
router.post("/clients", (0, auth_middleware_js_1.requirePermission)("clients.create"), admin_controller_js_1.createClient);
router.patch("/clients/:id", (0, auth_middleware_js_1.requirePermission)("clients.edit"), admin_controller_js_1.updateClient);
router.get("/clients/:id", (0, auth_middleware_js_1.requirePermission)("clients.view"), admin_controller_js_1.getClientById);
router.delete("/clients/:id", (0, auth_middleware_js_1.requirePermission)("clients.delete"), admin_controller_js_1.deleteClient);
// Employees Management
router.get("/employees", (0, auth_middleware_js_1.requirePermission)("employees.view"), admin_controller_js_1.getAllEmployees);
router.get("/employees/:id", (0, auth_middleware_js_1.requirePermission)("employees.view"), admin_controller_js_1.getEmployeeById);
router.post("/employees", (0, auth_middleware_js_1.requirePermission)("employees.create"), admin_controller_js_1.createEmployee);
router.patch("/employees/:id", (0, auth_middleware_js_1.requirePermission)("employees.edit"), admin_controller_js_1.updateEmployee);
router.delete("/employees/:id", (0, auth_middleware_js_1.requirePermission)("employees.delete"), admin_controller_js_1.deleteEmployee);
// Departments Management
router.get("/departments", (0, auth_middleware_js_1.requirePermission)("departments.view"), admin_controller_js_1.getAllDepartments);
router.post("/departments", (0, auth_middleware_js_1.requirePermission)("departments.create"), admin_controller_js_1.createDepartment);
router.patch("/departments/:id", (0, auth_middleware_js_1.requirePermission)("departments.edit"), admin_controller_js_1.updateDepartment);
router.delete("/departments/:id", (0, auth_middleware_js_1.requirePermission)("departments.delete"), admin_controller_js_1.deleteDepartment);
// Attendance Management
router.get("/attendance", (0, auth_middleware_js_1.requirePermission)("attendance.view"), admin_controller_js_1.getAllAttendance);
router.post("/attendance", (0, auth_middleware_js_1.requirePermission)("attendance.create"), admin_controller_js_1.createAttendance);
router.patch("/attendance/:id", (0, auth_middleware_js_1.requirePermission)("attendance.edit"), admin_controller_js_1.updateAttendance);
router.delete("/attendance/:id", (0, auth_middleware_js_1.requirePermission)("attendance.delete"), admin_controller_js_1.deleteAttendance);
// Leave Requests Management
router.get("/leave", (0, auth_middleware_js_1.requirePermission)("leave.view"), admin_controller_js_1.getAllLeaveRequests);
router.post("/leave", (0, auth_middleware_js_1.requirePermission)("leave.create"), admin_controller_js_1.createLeaveRequest);
router.patch("/leave/:id", (0, auth_middleware_js_1.requirePermission)("leave.approve"), admin_controller_js_1.updateLeaveRequest);
router.delete("/leave/:id", (0, auth_middleware_js_1.requirePermission)("leave.delete"), admin_controller_js_1.deleteLeaveRequest);
// Task Management
router.get("/tasks", (0, auth_middleware_js_1.requirePermission)("tasks.view"), admin_controller_js_1.getAllTasks);
router.post("/tasks", (0, auth_middleware_js_1.requirePermission)("tasks.create"), admin_controller_js_1.createTask);
router.patch("/tasks/:id", (0, auth_middleware_js_1.requirePermission)("tasks.edit", "tasks.update_status", "tasks.assign"), admin_controller_js_1.updateTask);
router.delete("/tasks/:id", (0, auth_middleware_js_1.requirePermission)("tasks.delete"), admin_controller_js_1.deleteTask);
// Project Management
router.get("/projects", (0, auth_middleware_js_1.requirePermission)("projects.view"), admin_controller_js_1.getAllProjects);
router.post("/projects", (0, auth_middleware_js_1.requirePermission)("projects.create"), admin_controller_js_1.createProject);
router.patch("/projects/:id", (0, auth_middleware_js_1.requirePermission)("projects.edit", "projects.update_status", "projects.assign"), admin_controller_js_1.updateProject);
router.delete("/projects/:id", (0, auth_middleware_js_1.requirePermission)("projects.delete"), admin_controller_js_1.deleteProject);
// Milestone Management
router.get("/milestones", (0, auth_middleware_js_1.requirePermission)("milestones.view"), admin_controller_js_1.getAllMilestones);
router.post("/milestones", (0, auth_middleware_js_1.requirePermission)("milestones.create"), admin_controller_js_1.createMilestone);
router.patch("/milestones/:id", (0, auth_middleware_js_1.requirePermission)("milestones.edit"), admin_controller_js_1.updateMilestone);
router.delete("/milestones/:id", (0, auth_middleware_js_1.requirePermission)("milestones.delete"), admin_controller_js_1.deleteMilestone);
// Invoice Management
router.get("/invoices", (0, auth_middleware_js_1.requirePermission)("invoices.view"), admin_controller_js_1.getAllInvoices);
router.post("/invoices", (0, auth_middleware_js_1.requirePermission)("invoices.create"), admin_controller_js_1.createInvoice);
router.patch("/invoices/:id", (0, auth_middleware_js_1.requirePermission)("invoices.edit"), admin_controller_js_1.updateInvoice);
router.delete("/invoices/:id", (0, auth_middleware_js_1.requirePermission)("invoices.delete"), admin_controller_js_1.deleteInvoice);
// Payment Management
router.get("/payments", (0, auth_middleware_js_1.requirePermission)("payments.view"), admin_controller_js_1.getAllPayments);
router.post("/payments", (0, auth_middleware_js_1.requirePermission)("payments.create"), admin_controller_js_1.createPayment);
router.patch("/payments/:id", (0, auth_middleware_js_1.requirePermission)("payments.edit"), admin_controller_js_1.updatePayment);
router.delete("/payments/:id", (0, auth_middleware_js_1.requirePermission)("payments.delete"), admin_controller_js_1.deletePayment);
// Proposal Management
router.get("/proposals", (0, auth_middleware_js_1.requirePermission)("proposals.view"), admin_controller_js_1.getAllProposals);
router.post("/proposals", (0, auth_middleware_js_1.requirePermission)("proposals.create"), admin_controller_js_1.createProposal);
router.patch("/proposals/:id", (0, auth_middleware_js_1.requirePermission)("proposals.edit"), admin_controller_js_1.updateProposal);
router.delete("/proposals/:id", (0, auth_middleware_js_1.requirePermission)("proposals.delete"), admin_controller_js_1.deleteProposal);
// Contract Management
router.get("/contracts", (0, auth_middleware_js_1.requirePermission)("contracts.view"), admin_controller_js_1.getAllContracts);
router.post("/contracts", (0, auth_middleware_js_1.requirePermission)("contracts.create"), admin_controller_js_1.createContract);
router.patch("/contracts/:id", (0, auth_middleware_js_1.requirePermission)("contracts.edit"), admin_controller_js_1.updateContract);
router.delete("/contracts/:id", (0, auth_middleware_js_1.requirePermission)("contracts.delete"), admin_controller_js_1.deleteContract);
// Message Management
router.get("/messages", (0, auth_middleware_js_1.requirePermission)("messages.view"), admin_controller_js_1.getAllMessages);
router.patch("/messages/:id", (0, auth_middleware_js_1.requirePermission)("messages.reply"), admin_controller_js_1.updateMessageStatus);
router.delete("/messages/:id", (0, auth_middleware_js_1.requirePermission)("messages.delete"), admin_controller_js_1.deleteMessage);
// Meeting Management
router.get("/meetings", (0, auth_middleware_js_1.requirePermission)("meetings.view"), admin_controller_js_1.getAllMeetings);
router.post("/meetings", (0, auth_middleware_js_1.requirePermission)("meetings.create"), admin_controller_js_1.createMeeting);
router.patch("/meetings/:id", (0, auth_middleware_js_1.requirePermission)("meetings.edit"), admin_controller_js_1.updateMeeting);
router.delete("/meetings/:id", (0, auth_middleware_js_1.requirePermission)("meetings.delete"), admin_controller_js_1.deleteMeeting);
// Ticket Management
router.get("/tickets", (0, auth_middleware_js_1.requirePermission)("support.view"), admin_controller_js_1.getAllTickets);
router.patch("/tickets/:id", (0, auth_middleware_js_1.requirePermission)("support.edit"), admin_controller_js_1.updateTicket);
router.delete("/tickets/:id", (0, auth_middleware_js_1.requirePermission)("support.delete"), admin_controller_js_1.deleteTicket);
// Audit Logs (Super Admin Only)
router.get("/audit-logs", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.getAuditLogs);
// Permissions (Super Admin Only)
router.get("/permissions", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.getPermissions);
// Roles (Super Admin Only)
router.get("/roles", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.getRoles);
router.post("/roles", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.createRole);
router.patch("/roles/:id", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.updateRole);
router.delete("/roles/:id", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.deleteRole);
// Services Management
router.get("/services", (0, auth_middleware_js_1.requirePermission)("services.view"), admin_controller_js_1.getAllServices);
router.post("/services", (0, auth_middleware_js_1.requirePermission)("services.create"), admin_controller_js_1.createService);
router.patch("/services/:id", (0, auth_middleware_js_1.requirePermission)("services.edit"), admin_controller_js_1.updateService);
router.delete("/services/:id", (0, auth_middleware_js_1.requirePermission)("services.delete"), admin_controller_js_1.deleteService);
// Media & Files Management
router.get("/media", (0, auth_middleware_js_1.requirePermission)("media.view", "files.view"), admin_controller_js_1.getAllMedia);
router.get("/media/:id/download", (0, auth_middleware_js_1.requirePermission)("media.download", "files.download"), admin_controller_js_1.downloadMedia);
router.delete("/media/:id", (0, auth_middleware_js_1.requirePermission)("media.delete", "files.delete"), admin_controller_js_1.deleteMedia);
// Careers Management
router.get("/careers", (0, auth_middleware_js_1.requirePermission)("recruitment.view"), admin_controller_js_1.getAllCareers);
router.post("/careers", (0, auth_middleware_js_1.requirePermission)("recruitment.create"), admin_controller_js_1.createCareer);
router.patch("/careers/:id", (0, auth_middleware_js_1.requirePermission)("recruitment.edit"), admin_controller_js_1.updateCareer);
router.delete("/careers/:id", (0, auth_middleware_js_1.requirePermission)("recruitment.delete"), admin_controller_js_1.deleteCareer);
// Dynamic Recruitment Management System (per-route permissions enforced inside router)
router.use("/recruitment", recruitment_admin_routes_js_1.default);
// Career Assistance Management System (per-route permissions enforced inside router)
router.use("/career-assistance", career_assistance_admin_routes_js_1.default);
// Certificate Generation & Management System (per-route permissions enforced inside router)
router.use("/certificates", certificate_admin_routes_js_1.default);
// Internship Offer Letters & Configuration
router.use("/internship-offers", internship_offer_routes_js_1.internshipOfferAdminRouter);
// Unified Admin Income Overview (Client Payments + Certificates + Career Guidance + Student Fees)
router.get("/income-overview", (0, auth_middleware_js_1.requirePermission)("payments.view", "dashboard.view_analytics", "certificates.payment.view"), admin_income_controller_js_1.getAdminIncomeOverview);
// Analytics & Reports
router.get("/analytics", (0, auth_middleware_js_1.requirePermission)("analytics.view"), admin_controller_js_1.getAdminAnalyticsData);
router.get("/reports", (0, auth_middleware_js_1.requirePermission)("reports.view"), admin_controller_js_1.getAdminReportsData);
// Dynamic Pricing Management
router.get("/pricing", (0, auth_middleware_js_1.requirePermission)("pricing.view"), pricing_controller_js_1.getAdminPricing);
router.post("/pricing", (0, auth_middleware_js_1.requirePermission)("pricing.create"), pricing_controller_js_1.createPricingPlan);
router.patch("/pricing/:id", (0, auth_middleware_js_1.requirePermission)("pricing.edit"), pricing_controller_js_1.updatePricingPlan);
router.delete("/pricing/:id", (0, auth_middleware_js_1.requirePermission)("pricing.delete"), pricing_controller_js_1.deletePricingPlan);
router.post("/pricing/reorder", (0, auth_middleware_js_1.requirePermission)("pricing.edit"), pricing_controller_js_1.reorderPricingPlans);
// Currency Management
router.get("/currencies", (0, auth_middleware_js_1.requirePermission)("pricing.view"), pricing_controller_js_1.getCurrencies);
router.post("/currencies", (0, auth_middleware_js_1.requirePermission)("pricing.create"), pricing_controller_js_1.createCurrency);
router.patch("/currencies/:id", (0, auth_middleware_js_1.requirePermission)("pricing.edit"), pricing_controller_js_1.updateCurrency);
router.delete("/currencies/:id", (0, auth_middleware_js_1.requirePermission)("pricing.delete"), pricing_controller_js_1.deleteCurrency);
// Master Data Export & Emergency Backups (Super Admin Only)
router.get("/export/excel", auth_middleware_js_1.requireSuperAdmin, pricing_controller_js_1.exportMasterExcel);
router.get("/backup/snapshot", auth_middleware_js_1.requireSuperAdmin, pricing_controller_js_1.getMasterDataSnapshot);
router.post("/backup/restore", auth_middleware_js_1.requireSuperAdmin, pricing_controller_js_1.restoreEmergencyBackup);
// Global Site Settings CMS (Super Admin Only)
router.get("/settings", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.getAdminSiteSettings);
router.put("/settings", auth_middleware_js_1.requireSuperAdmin, admin_controller_js_1.updateAdminSiteSettings);
// Admin Real-Time In-App Notifications (scoped strictly to the authenticated user & authorized admin/staff)
router.get("/notifications", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN"], ["dashboard.view"]), async (req, res) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        const notifications = await notification_model_js_1.Notification.find({ recipientId: userId })
            .sort({ createdAt: -1 })
            .limit(25)
            .lean();
        const unreadCount = await notification_model_js_1.Notification.countDocuments({
            recipientId: userId,
            isRead: false,
        });
        return res.json({
            success: true,
            data: { notifications, unreadCount },
        });
    }
    catch (error) {
        return res
            .status(500)
            .json({ success: false, message: error.message || "Failed to fetch notifications" });
    }
});
router.patch("/notifications/read-all", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN"], ["dashboard.view"]), async (req, res) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        await notification_model_js_1.Notification.updateMany({ recipientId: userId, isRead: false }, { $set: { isRead: true } });
        return res.json({ success: true });
    }
    catch (error) {
        return res
            .status(500)
            .json({ success: false, message: error.message || "Failed to mark notifications as read" });
    }
});
router.patch("/notifications/:id/read", (0, auth_middleware_js_1.requireRoleOrPermission)(["SUPER_ADMIN", "ADMIN"], ["dashboard.view"]), async (req, res) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        if (!mongoose_1.default.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid notification ID" });
        }
        const updated = await notification_model_js_1.Notification.findOneAndUpdate({ _id: req.params.id, recipientId: userId }, { $set: { isRead: true } }, { new: true });
        if (!updated) {
            return res.status(404).json({ success: false, message: "Notification not found" });
        }
        return res.json({ success: true });
    }
    catch (error) {
        return res
            .status(500)
            .json({ success: false, message: error.message || "Failed to update notification" });
    }
});
exports.default = router;
