"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetCareerAssistanceAdminFormConfig = exports.updateCareerAssistanceAdminFormConfig = exports.getCareerAssistanceAdminFormConfig = exports.deleteCareerAssistanceRegistration = exports.getCareerAssistanceReports = exports.initiateCareerAssistanceRefund = exports.listCareerAssistancePayments = exports.addCareerAssistanceSession = exports.addCareerAssistanceResource = exports.updateCareerAssistanceGuidance = exports.contactCareerAssistanceCandidate = exports.addCareerAssistanceInternalNote = exports.updateUnpaidLeadFollowUpStatus = exports.updateCareerAssistanceWorkflowStatus = exports.assignCareerAssistanceEmployee = exports.downloadCareerAssistanceResume = exports.getCareerAssistanceCandidateProfile = exports.listCareerAssistanceRegistrations = exports.getCareerAssistanceDashboard = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const fs_1 = __importDefault(require("fs"));
const career_assistance_constants_js_1 = require("../constants/career-assistance.constants.js");
const career_assistance_registration_model_js_1 = require("../models/career-assistance-registration.model.js");
const career_assistance_payment_model_js_1 = require("../models/career-assistance-payment.model.js");
const career_assistance_activity_model_js_1 = require("../models/career-assistance-activity.model.js");
const career_assistance_guidance_model_js_1 = require("../models/career-assistance-guidance.model.js");
const career_assistance_form_config_model_js_1 = require("../models/career-assistance-form-config.model.js");
const career_assistance_form_defaults_js_1 = require("../constants/career-assistance-form-defaults.js");
const employee_model_js_1 = require("../models/employee.model.js");
const user_model_js_1 = require("../models/user.model.js");
const notification_model_js_1 = require("../models/notification.model.js");
const audit_log_model_js_1 = require("../models/audit-log.model.js");
const career_assistance_storage_helper_js_1 = require("../helpers/career-assistance-storage.helper.js");
const career_assistance_validation_js_1 = require("../validations/career-assistance.validation.js");
const razorpay_service_js_1 = require("../services/razorpay.service.js");
const email_service_js_1 = require("../services/email.service.js");
const api_error_js_1 = require("../utils/api-error.js");
const api_response_js_1 = require("../utils/api-response.js");
const async_handler_js_1 = require("../utils/async-handler.js");
const index_js_1 = require("../socket/index.js");
const paramStr = (v) => Array.isArray(v) ? v[0] || "" : v || "";
function isGlobalCareerAssistanceViewer(req) {
    if (!req.user)
        return false;
    if (req.user.role === "SUPER_ADMIN" || req.user.role === "ADMIN")
        return true;
    return req.user.resourceScopes?.career_assistance === "all";
}
function buildScopeFilter(req) {
    if (isGlobalCareerAssistanceViewer(req))
        return {};
    const orConds = [];
    if (req.user?.userId && mongoose_1.default.Types.ObjectId.isValid(req.user.userId)) {
        orConds.push({ assignedUserId: new mongoose_1.default.Types.ObjectId(req.user.userId) });
    }
    if (req.user?.employeeId && mongoose_1.default.Types.ObjectId.isValid(req.user.employeeId)) {
        orConds.push({ assignedEmployeeId: new mongoose_1.default.Types.ObjectId(req.user.employeeId) });
    }
    if (orConds.length === 0) {
        // No match possible
        return { _id: new mongoose_1.default.Types.ObjectId("000000000000000000000000") };
    }
    return { $or: orConds };
}
function assertRegistrationScopeAccess(req, reg) {
    if (isGlobalCareerAssistanceViewer(req))
        return;
    const userIdStr = req.user?.userId || "";
    const empIdStr = req.user?.employeeId || "";
    const assignedUserStr = reg.assignedUserId?._id?.toString() || reg.assignedUserId?.toString() || "";
    const assignedEmpStr = reg.assignedEmployeeId?._id?.toString() || reg.assignedEmployeeId?.toString() || "";
    const matches = (userIdStr && assignedUserStr === userIdStr) ||
        (empIdStr && assignedEmpStr === empIdStr);
    if (!matches) {
        throw new api_error_js_1.ApiError(403, "Access denied. You can only access Career Assistance candidates assigned to you.");
    }
}
async function logActivity(params) {
    const isAdmin = params.req.user?.role === "SUPER_ADMIN" || params.req.user?.role === "ADMIN";
    await career_assistance_activity_model_js_1.CareerAssistanceActivity.create({
        registrationId: params.registrationId,
        action: params.action,
        performedBy: {
            userId: params.req.user?.userId ? new mongoose_1.default.Types.ObjectId(params.req.user.userId) : null,
            name: params.req.user?.name || params.req.user?.email || "Staff",
            role: params.req.user?.role || "EMPLOYEE",
            source: isAdmin ? "admin" : "employee",
        },
        notes: params.notes || "",
        metadata: params.metadata,
        timestamp: new Date(),
    });
}
function emitUpdate() {
    try {
        (0, index_js_1.getIO)().to("admin_room").emit("dashboard_update", { type: "career_assistance_update" });
    }
    catch { }
}
/**
 * GET /api/v1/admin/career-assistance/dashboard
 * Real database KPI metrics & revenue calculation (only captured verified payments).
 */
exports.getCareerAssistanceDashboard = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const scopeFilter = buildScopeFilter(req);
    const canViewPayments = req.user?.role === "SUPER_ADMIN" ||
        req.user?.role === "ADMIN" ||
        req.user?.permissions?.includes("career_assistance.payment.view");
    const [totalRegistrations, verifiedPaidRegistrations, pendingPayments, failedPayments, contactPending, contactedCandidates, assessmentStage, guidanceInProgress, completedCases, duplicateFlaggedCount, revenueAgg,] = await Promise.all([
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments(scopeFilter),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments({
            ...scopeFilter,
            paymentStatus: "PAYMENT_VERIFIED",
        }),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments({
            ...scopeFilter,
            paymentStatus: { $in: ["NOT_STARTED", "ORDER_CREATED", "PAYMENT_PENDING"] },
        }),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments({
            ...scopeFilter,
            paymentStatus: "PAYMENT_FAILED",
        }),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments({
            ...scopeFilter,
            paymentStatus: "PAYMENT_VERIFIED",
            currentWorkflowStatus: { $in: ["PAYMENT_VERIFIED", "NEW_REGISTRATION", "CONTACT_PENDING"] },
        }),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments({
            ...scopeFilter,
            paymentStatus: "PAYMENT_VERIFIED",
            currentWorkflowStatus: "CONTACTED",
        }),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments({
            ...scopeFilter,
            paymentStatus: "PAYMENT_VERIFIED",
            currentWorkflowStatus: { $in: ["ASSESSMENT_PENDING", "ASSESSMENT_COMPLETED"] },
        }),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments({
            ...scopeFilter,
            paymentStatus: "PAYMENT_VERIFIED",
            currentWorkflowStatus: "GUIDANCE_IN_PROGRESS",
        }),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments({
            ...scopeFilter,
            paymentStatus: "PAYMENT_VERIFIED",
            currentWorkflowStatus: { $in: ["GUIDANCE_COMPLETED", "CLOSED"] },
        }),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments({
            ...scopeFilter,
            duplicatePaymentFlag: true,
        }),
        canViewPayments && isGlobalCareerAssistanceViewer(req)
            ? career_assistance_payment_model_js_1.CareerAssistancePayment.aggregate([
                {
                    $match: {
                        paymentStatus: "PAYMENT_VERIFIED",
                        signatureVerified: true,
                    },
                },
                {
                    $group: {
                        _id: null,
                        totalPaise: { $sum: "$amount" },
                        totalInr: { $sum: "$amountInr" },
                        capturedCount: { $sum: 1 },
                    },
                },
            ])
            : Promise.resolve([]),
    ]);
    const activeGuidanceCases = contactPending + contactedCandidates + assessmentStage + guidanceInProgress;
    const actualRevenueInr = canViewPayments && isGlobalCareerAssistanceViewer(req)
        ? revenueAgg[0]?.totalInr ?? 0
        : null;
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
        stats: {
            totalRegistrations,
            verifiedPaidRegistrations,
            pendingPayments,
            failedPayments,
            contactPending,
            contactedCandidates,
            assessmentStage,
            guidanceInProgress,
            activeGuidanceCases,
            completedCases,
            duplicateFlaggedCount,
            actualRevenueInr,
            capturedPaymentRecords: revenueAgg[0]?.capturedCount ?? 0,
        },
        razorpayStatus: razorpay_service_js_1.RazorpayService.getPublicConfig(),
    }, "Career Assistance dashboard metrics retrieved."));
});
/**
 * GET /api/v1/admin/career-assistance/registrations
 * Searchable, filterable, sortable, paginated list of registrations.
 */
exports.listCareerAssistanceRegistrations = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const scopeFilter = buildScopeFilter(req);
    const { view = "all", search = "", paymentStatus = "", workflowStatus = "", careerStatus = "", assignedEmployeeId = "", dateFrom = "", dateTo = "", sortBy = "createdAt", sortOrder = "desc", page = "1", limit = "20", } = req.query;
    const filter = { ...scopeFilter };
    // View preset mapping for the 11 Admin tabs
    switch (view) {
        case "paid":
            filter.paymentStatus = "PAYMENT_VERIFIED";
            break;
        case "unpaid_leads":
            filter.paymentStatus = { $in: ["NOT_STARTED", "ORDER_CREATED", "PAYMENT_PENDING", "PAYMENT_FAILED"] };
            break;
        case "pending_payments":
            filter.paymentStatus = { $in: ["NOT_STARTED", "ORDER_CREATED", "PAYMENT_PENDING", "PAYMENT_FAILED"] };
            break;
        case "contact_pending":
            filter.paymentStatus = "PAYMENT_VERIFIED";
            filter.currentWorkflowStatus = { $in: ["PAYMENT_VERIFIED", "NEW_REGISTRATION", "CONTACT_PENDING"] };
            break;
        case "contacted":
            filter.paymentStatus = "PAYMENT_VERIFIED";
            filter.currentWorkflowStatus = "CONTACTED";
            break;
        case "assessment":
            filter.paymentStatus = "PAYMENT_VERIFIED";
            filter.currentWorkflowStatus = { $in: ["ASSESSMENT_PENDING", "ASSESSMENT_COMPLETED"] };
            break;
        case "guidance_in_progress":
            filter.paymentStatus = "PAYMENT_VERIFIED";
            filter.currentWorkflowStatus = "GUIDANCE_IN_PROGRESS";
            break;
        case "completed":
            filter.paymentStatus = "PAYMENT_VERIFIED";
            filter.currentWorkflowStatus = { $in: ["GUIDANCE_COMPLETED", "CLOSED"] };
            break;
    }
    if (paymentStatus && paymentStatus !== "all") {
        filter.paymentStatus = paymentStatus;
    }
    if (workflowStatus && workflowStatus !== "all") {
        filter.currentWorkflowStatus = workflowStatus;
    }
    const leadStatus = req.query.leadFollowUpStatus;
    if (leadStatus && leadStatus !== "all") {
        filter.leadFollowUpStatus = leadStatus;
    }
    if (careerStatus && careerStatus !== "all") {
        filter.careerStatus = careerStatus;
    }
    if (assignedEmployeeId && assignedEmployeeId !== "all" && isGlobalCareerAssistanceViewer(req)) {
        if (assignedEmployeeId === "unassigned") {
            filter.assignedEmployeeId = null;
        }
        else if (mongoose_1.default.Types.ObjectId.isValid(assignedEmployeeId)) {
            filter.assignedEmployeeId = new mongoose_1.default.Types.ObjectId(assignedEmployeeId);
        }
    }
    if (dateFrom || dateTo) {
        filter.createdAt = {};
        if (dateFrom) {
            const fromD = new Date(dateFrom);
            if (!isNaN(fromD.getTime()))
                filter.createdAt.$gte = fromD;
        }
        if (dateTo) {
            const toD = new Date(dateTo);
            if (!isNaN(toD.getTime())) {
                toD.setHours(23, 59, 59, 999);
                filter.createdAt.$lte = toD;
            }
        }
        if (Object.keys(filter.createdAt).length === 0)
            delete filter.createdAt;
    }
    if (search && search.trim()) {
        const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escaped, "i");
        filter.$and = filter.$and || [];
        filter.$and.push({
            $or: [
                { registrationReference: regex },
                { fullName: regex },
                { email: regex },
                { phone: regex },
                { desiredRole: regex },
                { city: regex },
            ],
        });
    }
    const pageNum = Math.max(1, parseInt(page || "1", 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit || "20", 10) || 20));
    const skip = (pageNum - 1) * limitNum;
    const allowedSortFields = new Set([
        "createdAt",
        "fullName",
        "paymentStatus",
        "currentWorkflowStatus",
        "verifiedAt",
    ]);
    const sortField = allowedSortFields.has(sortBy) ? sortBy : "createdAt";
    const sortDir = sortOrder === "asc" ? 1 : -1;
    const [items, total] = await Promise.all([
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.find(filter)
            .select("-internalNotes -publicAccessTokenHash")
            .populate("assignedEmployeeId", "name email employeeId designation")
            .sort({ [sortField]: sortDir })
            .skip(skip)
            .limit(limitNum)
            .lean(),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.countDocuments(filter),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
        registrations: items,
        pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            totalPages: Math.max(1, Math.ceil(total / limitNum)),
        },
    }, "Career Assistance registrations retrieved."));
});
/**
 * GET /api/v1/admin/career-assistance/registrations/:id
 * Complete candidate profile (Sections A-N) + assignable employees list.
 */
exports.getCareerAssistanceCandidateProfile = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id)
        .populate("assignedEmployeeId", "name email employeeId designation department userId")
        .populate("assignedUserId", "name email role")
        .lean();
    if (!registration) {
        throw new api_error_js_1.ApiError(404, "Candidate registration not found.");
    }
    assertRegistrationScopeAccess(req, registration);
    const canViewPayments = req.user?.role === "SUPER_ADMIN" ||
        req.user?.role === "ADMIN" ||
        req.user?.permissions?.includes("career_assistance.payment.view");
    const canAssign = req.user?.role === "SUPER_ADMIN" ||
        req.user?.role === "ADMIN" ||
        req.user?.permissions?.includes("career_assistance.assign");
    const [payments, guidance, activities, employees] = await Promise.all([
        canViewPayments
            ? career_assistance_payment_model_js_1.CareerAssistancePayment.find({ registrationId: registration._id })
                .sort({ createdAt: -1 })
                .lean()
            : Promise.resolve([]),
        career_assistance_guidance_model_js_1.CareerAssistanceGuidance.findOne({ registrationId: registration._id }).lean(),
        career_assistance_activity_model_js_1.CareerAssistanceActivity.find({ registrationId: registration._id })
            .sort({ timestamp: -1 })
            .limit(100)
            .lean(),
        canAssign
            ? employee_model_js_1.Employee.find({ status: "active" })
                .select("_id name email employeeId designation department userId")
                .sort({ name: 1 })
                .lean()
            : Promise.resolve([]),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
        registration,
        payments,
        guidance,
        activities,
        assignableEmployees: employees,
    }, "Complete candidate profile retrieved."));
});
/**
 * GET /api/v1/admin/career-assistance/registrations/:id/resume
 * Authorized private resume download/inline view.
 */
exports.downloadCareerAssistanceResume = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id).lean();
    if (!registration) {
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    }
    assertRegistrationScopeAccess(req, registration);
    const resumeRef = registration.resumeFileReference;
    if (!resumeRef?.relativePath) {
        throw new api_error_js_1.ApiError(404, "No resume document uploaded for this candidate.");
    }
    const resolvedPath = (0, career_assistance_storage_helper_js_1.resolvePrivateCareerAssistanceResumePath)(resumeRef.relativePath);
    if (!fs_1.default.existsSync(resolvedPath)) {
        throw new api_error_js_1.ApiError(404, "Resume file not found in private storage.");
    }
    await logActivity({
        registrationId: registration._id,
        action: "RESUME_ACCESSED",
        req,
        notes: `Downloaded/viewed resume (${resumeRef.originalName}).`,
    });
    const isInline = String(req.query.inline || "") === "true";
    const disposition = isInline ? "inline" : "attachment";
    res.setHeader("Content-Type", resumeRef.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", `${disposition}; filename="${encodeURIComponent(resumeRef.originalName || "resume.pdf")}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    fs_1.default.createReadStream(resolvedPath).pipe(res);
});
/**
 * PATCH /api/v1/admin/career-assistance/registrations/:id/assign
 * Assigns an employee/mentor and notifies them in-app.
 */
exports.assignCareerAssistanceEmployee = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const parsed = career_assistance_validation_js_1.assignEmployeeSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, "Invalid employee assignment payload.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id);
    if (!registration) {
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    }
    if (registration.paymentStatus !== "PAYMENT_VERIFIED") {
        throw new api_error_js_1.ApiError(400, "Unpaid registrations cannot be assigned into the verified Career Assistance workflow.");
    }
    const { employeeId } = parsed.data;
    if (!employeeId) {
        registration.assignedEmployeeId = null;
        registration.assignedUserId = null;
        registration.assignedAt = undefined;
        await registration.save();
        await logActivity({
            registrationId: registration._id,
            action: "EMPLOYEE_UNASSIGNED",
            req,
            notes: "Cleared assigned mentor/employee.",
        });
        emitUpdate();
        return res
            .status(200)
            .json(new api_response_js_1.ApiResponse(200, { registration }, "Employee assignment cleared."));
    }
    if (!mongoose_1.default.Types.ObjectId.isValid(employeeId)) {
        throw new api_error_js_1.ApiError(400, "Invalid employee ID.");
    }
    const employee = await employee_model_js_1.Employee.findById(employeeId).lean();
    if (!employee) {
        throw new api_error_js_1.ApiError(404, "Employee not found.");
    }
    if (employee.status !== "active") {
        throw new api_error_js_1.ApiError(400, `Cannot assign candidate to inactive employee (${employee.status}).`);
    }
    let targetUserId = employee.userId || null;
    if (!targetUserId && employee.email) {
        const linkedUser = await user_model_js_1.User.findOne({ email: employee.email.toLowerCase() }).select("_id").lean();
        if (linkedUser)
            targetUserId = linkedUser._id;
    }
    registration.assignedEmployeeId = employee._id;
    registration.assignedUserId = targetUserId;
    registration.assignedAt = new Date();
    if (registration.currentWorkflowStatus === "PAYMENT_VERIFIED") {
        registration.currentWorkflowStatus = "CONTACT_PENDING";
    }
    await registration.save();
    await logActivity({
        registrationId: registration._id,
        action: "EMPLOYEE_ASSIGNED",
        req,
        notes: `Assigned to ${employee.name} (${employee.designation}).`,
        metadata: { employeeId: employee._id.toString(), employeeName: employee.name },
    });
    if (targetUserId) {
        await notification_model_js_1.Notification.create({
            recipientId: targetUserId,
            title: "Career Assistance Candidate Assigned",
            message: `${registration.fullName} (${registration.registrationReference}) has been assigned to you for career guidance.`,
            type: "info",
            link: `/employee/workspace/career_assistance/${registration._id}`,
        });
    }
    emitUpdate();
    res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, { registration, assignedEmployee: employee }, "Employee assigned successfully."));
});
/**
 * PATCH /api/v1/admin/career-assistance/registrations/:id/status
 * Updates guidance workflow status (strictly blocks unpaid registrations).
 */
exports.updateCareerAssistanceWorkflowStatus = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const parsed = career_assistance_validation_js_1.updateWorkflowStatusSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid workflow status.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id);
    if (!registration) {
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    }
    assertRegistrationScopeAccess(req, registration);
    if (registration.paymentStatus !== "PAYMENT_VERIFIED") {
        throw new api_error_js_1.ApiError(400, "Unpaid or unverified registrations cannot enter the Career Assistance guidance workflow.");
    }
    const prevStatus = registration.currentWorkflowStatus;
    const { status, notes } = parsed.data;
    registration.currentWorkflowStatus = status;
    await registration.save();
    if (status === "GUIDANCE_COMPLETED" || status === "CLOSED") {
        await career_assistance_guidance_model_js_1.CareerAssistanceGuidance.findOneAndUpdate({ registrationId: registration._id }, {
            $set: {
                completionStatus: "completed",
                progress: 100,
                updatedBy: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : null,
            },
        });
    }
    else if (status === "GUIDANCE_IN_PROGRESS") {
        await career_assistance_guidance_model_js_1.CareerAssistanceGuidance.findOneAndUpdate({ registrationId: registration._id, completionStatus: "not_started" }, {
            $set: {
                completionStatus: "in_progress",
                progress: 50,
                updatedBy: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : null,
            },
        });
    }
    await logActivity({
        registrationId: registration._id,
        action: "WORKFLOW_STATUS_UPDATED",
        req,
        notes: `Workflow status changed from ${prevStatus} to ${status}.${notes ? ` Note: ${notes}` : ""}`,
        metadata: { from: prevStatus, to: status },
    });
    emitUpdate();
    res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, { registration }, `Status updated to ${status}.`));
});
/**
 * PATCH /api/v1/admin/career-assistance/registrations/:id/lead-status
 * Updates follow-up status for unpaid / partial / drop-off leads so team can call, explain, and track outreach
 * WITHOUT moving unpaid candidates into the verified paid guidance workflow.
 */
exports.updateUnpaidLeadFollowUpStatus = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const parsed = career_assistance_validation_js_1.updateLeadFollowUpStatusSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid lead follow-up status.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id);
    if (!registration) {
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    }
    assertRegistrationScopeAccess(req, registration);
    if (registration.paymentStatus === "PAYMENT_VERIFIED") {
        throw new api_error_js_1.ApiError(400, "This candidate has already paid. Please use the verified guidance workflow status instead.");
    }
    const prevLeadStatus = registration.leadFollowUpStatus;
    registration.leadFollowUpStatus = parsed.data.leadFollowUpStatus;
    await registration.save();
    await logActivity({
        registrationId: registration._id,
        action: "UNPAID_LEAD_STATUS_UPDATED",
        req,
        notes: `Lead follow-up status changed from ${prevLeadStatus} to ${parsed.data.leadFollowUpStatus}.${parsed.data.notes ? ` Note: ${parsed.data.notes}` : ""}`,
        metadata: { from: prevLeadStatus, to: parsed.data.leadFollowUpStatus },
    });
    emitUpdate();
    res.status(200).json(new api_response_js_1.ApiResponse(200, { registration }, `Unpaid lead follow-up status updated to ${parsed.data.leadFollowUpStatus}.`));
});
/**
 * POST /api/v1/admin/career-assistance/registrations/:id/notes
 * Adds private internal note (never exposed to candidates).
 */
exports.addCareerAssistanceInternalNote = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const parsed = career_assistance_validation_js_1.addInternalNoteSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid note.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id);
    if (!registration) {
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    }
    assertRegistrationScopeAccess(req, registration);
    registration.internalNotes.unshift({
        note: parsed.data.note,
        authorId: new mongoose_1.default.Types.ObjectId(req.user.userId),
        authorName: req.user?.name || req.user?.email || "Staff",
        authorRole: req.user?.role || "EMPLOYEE",
        createdAt: new Date(),
    });
    await registration.save();
    await logActivity({
        registrationId: registration._id,
        action: "INTERNAL_NOTE_ADDED",
        req,
        notes: "Added private internal note.",
    });
    res
        .status(201)
        .json(new api_response_js_1.ApiResponse(201, { internalNotes: registration.internalNotes }, "Internal note added."));
});
/**
 * POST /api/v1/admin/career-assistance/registrations/:id/contact
 * Logs candidate outreach attempt and optionally dispatches an email via existing SMTP service.
 */
exports.contactCareerAssistanceCandidate = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const parsed = career_assistance_validation_js_1.contactCandidateSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid contact payload.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id);
    if (!registration) {
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    }
    assertRegistrationScopeAccess(req, registration);
    const { channel, summary, outcome, nextFollowUpDate, emailSubject, emailMessage } = parsed.data;
    let emailSent = false;
    if (channel === "email" && emailSubject && emailMessage) {
        emailSent = await (0, email_service_js_1.sendCareerAssistanceCandidateEmail)({
            toEmail: registration.email,
            candidateName: registration.fullName,
            registrationReference: registration.registrationReference,
            subject: emailSubject,
            message: emailMessage,
            senderName: req.user?.name || "Softverra Career Guidance Team",
        });
    }
    registration.contactHistory.unshift({
        channel,
        summary,
        outcome: outcome || (channel === "email" ? (emailSent ? "Email sent" : "Email queued/logged (SMTP unavailable)") : ""),
        nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate) : null,
        contactedBy: {
            userId: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined,
            name: req.user?.name || req.user?.email || "Staff",
            email: req.user?.email,
        },
        contactedAt: new Date(),
    });
    if (registration.paymentStatus === "PAYMENT_VERIFIED" &&
        ["PAYMENT_VERIFIED", "NEW_REGISTRATION", "CONTACT_PENDING"].includes(registration.currentWorkflowStatus)) {
        registration.currentWorkflowStatus = "CONTACTED";
    }
    else if (registration.paymentStatus !== "PAYMENT_VERIFIED" &&
        registration.leadFollowUpStatus === "NEW_LEAD") {
        registration.leadFollowUpStatus = "CALLED_EXPLAINED";
    }
    await registration.save();
    await logActivity({
        registrationId: registration._id,
        action: `CANDIDATE_CONTACTED_${channel.toUpperCase()}`,
        req,
        notes: summary,
        metadata: { channel, outcome, emailSent },
    });
    emitUpdate();
    res.status(201).json(new api_response_js_1.ApiResponse(201, {
        contactHistory: registration.contactHistory,
        currentWorkflowStatus: registration.currentWorkflowStatus,
        emailSent,
    }, channel === "email" && emailSubject && emailMessage && !emailSent
        ? "Contact logged, but live email delivery could not complete (check SMTP configuration)."
        : "Candidate contact logged."));
});
/**
 * PUT /api/v1/admin/career-assistance/registrations/:id/guidance
 * Updates assessment findings, weaknesses, recommendations, guidance plan, and progress.
 */
exports.updateCareerAssistanceGuidance = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const parsed = career_assistance_validation_js_1.updateGuidanceSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid guidance data.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id);
    if (!registration) {
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    }
    assertRegistrationScopeAccess(req, registration);
    if (registration.paymentStatus !== "PAYMENT_VERIFIED") {
        throw new api_error_js_1.ApiError(400, "Cannot record assessment or guidance for an unpaid registration.");
    }
    const updatePayload = {
        updatedBy: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : null,
    };
    const fields = parsed.data;
    if (fields.candidateProblem !== undefined)
        updatePayload.candidateProblem = fields.candidateProblem;
    if (fields.assessment !== undefined)
        updatePayload.assessment = fields.assessment;
    if (fields.identifiedProblems !== undefined)
        updatePayload.identifiedProblems = fields.identifiedProblems;
    if (fields.identifiedWeaknesses !== undefined)
        updatePayload.identifiedWeaknesses = fields.identifiedWeaknesses;
    if (fields.recommendations !== undefined)
        updatePayload.recommendations = fields.recommendations;
    if (fields.guidancePlan !== undefined)
        updatePayload.guidancePlan = fields.guidancePlan;
    if (fields.guidanceNotes !== undefined)
        updatePayload.guidanceNotes = fields.guidanceNotes;
    if (fields.progress !== undefined)
        updatePayload.progress = fields.progress;
    if (fields.completionStatus !== undefined)
        updatePayload.completionStatus = fields.completionStatus;
    const guidance = await career_assistance_guidance_model_js_1.CareerAssistanceGuidance.findOneAndUpdate({ registrationId: registration._id }, { $set: updatePayload }, { upsert: true, new: true });
    if (fields.assessment &&
        ["PAYMENT_VERIFIED", "NEW_REGISTRATION", "CONTACT_PENDING", "CONTACTED", "ASSESSMENT_PENDING"].includes(registration.currentWorkflowStatus)) {
        registration.currentWorkflowStatus = "ASSESSMENT_COMPLETED";
        await registration.save();
    }
    await logActivity({
        registrationId: registration._id,
        action: "ASSESSMENT_AND_GUIDANCE_UPDATED",
        req,
        notes: "Updated assessment findings, weaknesses, and personalized guidance recommendations.",
    });
    emitUpdate();
    res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, { guidance, currentWorkflowStatus: registration.currentWorkflowStatus }, "Guidance plan saved."));
});
/**
 * POST /api/v1/admin/career-assistance/registrations/:id/resources
 * Shares a learning resource with the candidate record.
 */
exports.addCareerAssistanceResource = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const parsed = career_assistance_validation_js_1.addGuidanceResourceSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid resource payload.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id);
    if (!registration)
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    assertRegistrationScopeAccess(req, registration);
    if (registration.paymentStatus !== "PAYMENT_VERIFIED") {
        throw new api_error_js_1.ApiError(400, "Cannot add guidance resources for an unpaid registration.");
    }
    const guidance = await career_assistance_guidance_model_js_1.CareerAssistanceGuidance.findOneAndUpdate({ registrationId: registration._id }, {
        $push: {
            resourcesShared: {
                ...parsed.data,
                sharedBy: {
                    userId: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined,
                    name: req.user?.name || req.user?.email || "Mentor",
                },
                sharedAt: new Date(),
            },
        },
        $set: {
            updatedBy: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : null,
        },
    }, { upsert: true, new: true });
    await logActivity({
        registrationId: registration._id,
        action: "LEARNING_RESOURCE_SHARED",
        req,
        notes: `Shared resource: ${parsed.data.title}`,
    });
    res.status(201).json(new api_response_js_1.ApiResponse(201, { guidance }, "Learning resource added."));
});
/**
 * POST /api/v1/admin/career-assistance/registrations/:id/sessions
 * Records a guidance interaction/session and next follow-up date.
 */
exports.addCareerAssistanceSession = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const parsed = career_assistance_validation_js_1.addGuidanceSessionSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid session payload.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id);
    if (!registration)
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    assertRegistrationScopeAccess(req, registration);
    if (registration.paymentStatus !== "PAYMENT_VERIFIED") {
        throw new api_error_js_1.ApiError(400, "Cannot record guidance sessions for an unpaid registration.");
    }
    const sessionDate = new Date(parsed.data.sessionDate);
    if (isNaN(sessionDate.getTime())) {
        throw new api_error_js_1.ApiError(400, "Invalid session date.");
    }
    const nextFollowUpDate = parsed.data.nextFollowUpDate
        ? new Date(parsed.data.nextFollowUpDate)
        : null;
    const guidance = await career_assistance_guidance_model_js_1.CareerAssistanceGuidance.findOneAndUpdate({ registrationId: registration._id }, {
        $push: {
            sessionHistory: {
                sessionDate,
                mode: parsed.data.mode,
                summary: parsed.data.summary,
                outcome: parsed.data.outcome,
                nextFollowUpDate: nextFollowUpDate && !isNaN(nextFollowUpDate.getTime()) ? nextFollowUpDate : null,
                recordedBy: {
                    userId: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined,
                    name: req.user?.name || req.user?.email || "Mentor",
                },
                recordedAt: new Date(),
            },
        },
        $set: {
            completionStatus: "in_progress",
            updatedBy: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : null,
        },
    }, { upsert: true, new: true });
    if (["PAYMENT_VERIFIED", "NEW_REGISTRATION", "CONTACT_PENDING", "CONTACTED", "ASSESSMENT_PENDING", "ASSESSMENT_COMPLETED"].includes(registration.currentWorkflowStatus)) {
        registration.currentWorkflowStatus = "GUIDANCE_IN_PROGRESS";
        await registration.save();
    }
    await logActivity({
        registrationId: registration._id,
        action: "GUIDANCE_SESSION_RECORDED",
        req,
        notes: `${parsed.data.mode}: ${parsed.data.summary}`,
    });
    emitUpdate();
    res.status(201).json(new api_response_js_1.ApiResponse(201, { guidance, currentWorkflowStatus: registration.currentWorkflowStatus }, "Guidance session recorded."));
});
/**
 * GET /api/v1/admin/career-assistance/payments
 * Lists all Razorpay payment & reconciliation records.
 */
exports.listCareerAssistancePayments = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const scopeFilter = buildScopeFilter(req);
    let regFilterIds = null;
    if (Object.keys(scopeFilter).length > 0) {
        const scopedRegs = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.find(scopeFilter).select("_id").lean();
        regFilterIds = scopedRegs.map((r) => r._id);
    }
    const { status = "all", duplicatesOnly = "false", page = "1", limit = "30" } = req.query;
    const query = {};
    if (regFilterIds !== null) {
        query.registrationId = { $in: regFilterIds };
    }
    if (status && status !== "all") {
        query.paymentStatus = status;
    }
    if (duplicatesOnly === "true") {
        query.isDuplicatePayment = true;
    }
    const pageNum = Math.max(1, parseInt(page || "1", 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit || "30", 10) || 30));
    const [payments, total] = await Promise.all([
        career_assistance_payment_model_js_1.CareerAssistancePayment.find(query)
            .populate("registrationId", "fullName email phone registrationReference currentWorkflowStatus")
            .sort({ createdAt: -1 })
            .skip((pageNum - 1) * limitNum)
            .limit(limitNum)
            .lean(),
        career_assistance_payment_model_js_1.CareerAssistancePayment.countDocuments(query),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
        payments,
        pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            totalPages: Math.max(1, Math.ceil(total / limitNum)),
        },
    }, "Career Assistance payment records retrieved."));
});
/**
 * POST /api/v1/admin/career-assistance/payments/:paymentId/refund
 * Initiates a Razorpay refund (or records reconciliation refund for Super Admin/Admin only).
 * Employees are strictly blocked from modifying payment status manually.
 */
exports.initiateCareerAssistanceRefund = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    if (req.user?.role !== "SUPER_ADMIN" && req.user?.role !== "ADMIN") {
        throw new api_error_js_1.ApiError(403, "Access denied. Only Administrators can initiate refunds or modify payment reconciliation status.");
    }
    const paymentId = paramStr(req.params.paymentId);
    if (!mongoose_1.default.Types.ObjectId.isValid(paymentId)) {
        throw new api_error_js_1.ApiError(400, "Invalid payment record ID.");
    }
    const parsed = career_assistance_validation_js_1.initiateRefundSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid refund request.");
    }
    const payment = await career_assistance_payment_model_js_1.CareerAssistancePayment.findById(paymentId);
    if (!payment) {
        throw new api_error_js_1.ApiError(404, "Payment record not found.");
    }
    if (payment.paymentStatus !== "PAYMENT_VERIFIED") {
        throw new api_error_js_1.ApiError(400, "Only verified captured payments can be refunded.");
    }
    if (!payment.razorpayPaymentId) {
        throw new api_error_js_1.ApiError(400, "Missing Razorpay payment ID for refund.");
    }
    const { reason, processViaRazorpay, markOnlyIfManual } = parsed.data;
    let refundRes = null;
    if (processViaRazorpay && !markOnlyIfManual) {
        refundRes = await razorpay_service_js_1.RazorpayService.initiateRefund({
            paymentId: payment.razorpayPaymentId,
            amountPaise: payment.amount || career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_PAISE,
            notes: {
                registrationReference: payment.registrationReference,
                reason,
                initiatedBy: req.user.email,
            },
        });
    }
    const refundStatus = refundRes?.status === "processed" ? "REFUNDED" : "REFUND_PENDING";
    payment.paymentStatus = refundStatus;
    payment.refundId = refundRes?.id || `MANUAL-${Date.now()}`;
    payment.refundAmount = payment.amount || career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_PAISE;
    payment.refundStatus = refundRes?.status || "manual_initiated";
    payment.refundNotes = reason;
    if (refundStatus === "REFUNDED") {
        payment.refundedAt = new Date();
        payment.reconciliationStatus = "refunded";
    }
    else {
        payment.reconciliationStatus = "refund_initiated";
    }
    await payment.save();
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(payment.registrationId);
    if (registration) {
        if (!payment.isDuplicatePayment && registration.razorpayPaymentId === payment.razorpayPaymentId) {
            registration.paymentStatus = refundStatus;
        }
        registration.refundRequest = {
            status: refundStatus === "REFUNDED" ? "refunded" : "processing",
            reason,
            requestedAt: registration.refundRequest?.requestedAt || new Date(),
            reviewedAt: new Date(),
            reviewedBy: new mongoose_1.default.Types.ObjectId(req.user.userId),
            adminRemarks: reason,
        };
        await registration.save();
        await logActivity({
            registrationId: registration._id,
            action: "PAYMENT_REFUND_INITIATED",
            req,
            notes: `Refund initiated for payment ${payment.razorpayPaymentId} (${payment.refundId}). Reason: ${reason}`,
        });
    }
    await audit_log_model_js_1.AuditLog.create({
        userId: req.user.userId,
        action: "CAREER_ASSISTANCE_REFUND_INITIATED",
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.get("user-agent") || "Unknown",
        details: {
            paymentId: payment._id.toString(),
            razorpayPaymentId: payment.razorpayPaymentId,
            refundId: payment.refundId,
            reason,
        },
    });
    emitUpdate();
    res.status(200).json(new api_response_js_1.ApiResponse(200, { payment }, "Refund initiated and recorded."));
});
/**
 * GET /api/v1/admin/career-assistance/reports
 * Real DB aggregated reports for workflow distribution, challenges, career status, and revenue.
 */
exports.getCareerAssistanceReports = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const scopeFilter = buildScopeFilter(req);
    const [byWorkflowStatus, byCareerStatus, byPaymentStatus, topChallenges, dailyTrend] = await Promise.all([
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.aggregate([
            { $match: scopeFilter },
            { $group: { _id: "$currentWorkflowStatus", count: { $sum: 1 } } },
        ]),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.aggregate([
            { $match: scopeFilter },
            { $group: { _id: "$careerStatus", count: { $sum: 1 } } },
        ]),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.aggregate([
            { $match: scopeFilter },
            { $group: { _id: "$paymentStatus", count: { $sum: 1 } } },
        ]),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.aggregate([
            { $match: { ...scopeFilter, paymentStatus: "PAYMENT_VERIFIED" } },
            { $unwind: "$careerChallenges" },
            { $group: { _id: "$careerChallenges", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 },
        ]),
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.aggregate([
            {
                $match: {
                    ...scopeFilter,
                    createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
                },
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    registrations: { $sum: 1 },
                    verifiedPaid: {
                        $sum: { $cond: [{ $eq: ["$paymentStatus", "PAYMENT_VERIFIED"] }, 1, 0] },
                    },
                },
            },
            { $sort: { _id: 1 } },
        ]),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
        byWorkflowStatus,
        byCareerStatus,
        byPaymentStatus,
        topChallenges,
        dailyTrend,
        workflowOrder: career_assistance_constants_js_1.GUIDANCE_WORKFLOW_STATUSES,
        feeInr: career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_INR,
    }, "Career Assistance reports generated."));
});
/**
 * DELETE /api/v1/admin/career-assistance/registrations/:id
 * Deletes a registration (and cleans up private resume storage + related guidance/activity).
 */
exports.deleteCareerAssistanceRegistration = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = paramStr(req.params.id);
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
        throw new api_error_js_1.ApiError(400, "Invalid registration ID.");
    }
    const registration = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(id);
    if (!registration) {
        throw new api_error_js_1.ApiError(404, "Registration not found.");
    }
    // Preserve verified financial payment audit trail by blocking hard-delete of paid records unless anonymized
    if (registration.paymentStatus === "PAYMENT_VERIFIED" && req.query.anonymize === "true") {
        (0, career_assistance_storage_helper_js_1.deleteCareerAssistanceFolder)(registration.registrationReference);
        registration.fullName = "Anonymized Candidate";
        registration.email = `anonymized.${registration._id}@deleted.local`;
        registration.phone = "0000000000";
        registration.whatsapp = "";
        registration.linkedinUrl = "";
        registration.githubUrl = "";
        registration.portfolioUrl = "";
        registration.resumeFileReference = null;
        registration.isAnonymized = true;
        await registration.save();
        await audit_log_model_js_1.AuditLog.create({
            userId: req.user?.userId,
            action: "CAREER_ASSISTANCE_ANONYMIZED",
            ipAddress: req.ip || "127.0.0.1",
            userAgent: req.get("user-agent") || "Unknown",
            details: { registrationReference: registration.registrationReference },
        });
        emitUpdate();
        return res.status(200).json(new api_response_js_1.ApiResponse(200, { anonymized: true }, "Candidate personal data anonymized while preserving statutory payment reference."));
    }
    (0, career_assistance_storage_helper_js_1.deleteCareerAssistanceFolder)(registration.registrationReference);
    await Promise.all([
        career_assistance_registration_model_js_1.CareerAssistanceRegistration.deleteOne({ _id: registration._id }),
        career_assistance_guidance_model_js_1.CareerAssistanceGuidance.deleteOne({ registrationId: registration._id }),
        career_assistance_activity_model_js_1.CareerAssistanceActivity.deleteMany({ registrationId: registration._id }),
        career_assistance_payment_model_js_1.CareerAssistancePayment.deleteMany({
            registrationId: registration._id,
            paymentStatus: { $ne: "PAYMENT_VERIFIED" },
        }),
    ]);
    await audit_log_model_js_1.AuditLog.create({
        userId: req.user?.userId,
        action: "CAREER_ASSISTANCE_REGISTRATION_DELETED",
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.get("user-agent") || "Unknown",
        details: { registrationReference: registration.registrationReference },
    });
    emitUpdate();
    res.status(200).json(new api_response_js_1.ApiResponse(200, { deleted: true }, "Registration deleted."));
});
/**
 * GET /api/v1/admin/career-assistance/form-config
 * Returns full dynamic steps/fields configuration for the Admin Form & Step Builder.
 */
exports.getCareerAssistanceAdminFormConfig = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const config = await (0, career_assistance_form_config_model_js_1.getActiveCareerAssistanceFormConfig)();
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
        steps: config.steps,
        updatedAt: config.updatedAt,
    }, "Career Assistance form configuration retrieved."));
});
/**
 * PUT /api/v1/admin/career-assistance/form-config
 * Allows Admin to dynamically add, remove, reorder, enable/disable steps, fields, and selectable options.
 */
exports.updateCareerAssistanceAdminFormConfig = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = career_assistance_validation_js_1.updateFormConfigSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid form configuration.");
    }
    const normalizedSteps = parsed.data.steps.map((step, sIdx) => ({
        ...step,
        order: sIdx,
        fields: step.fields.map((f, fIdx) => ({
            ...f,
            order: fIdx,
            options: Array.from(new Set((f.options || []).map((o) => o.trim()).filter(Boolean))),
        })),
    }));
    // Ensure core candidate identity & resume fields remain present and enabled
    const allFields = normalizedSteps.flatMap((s) => (s.enabled ? s.fields : []));
    const activeKeys = new Set(allFields.filter((f) => f.enabled).map((f) => f.fieldKey));
    for (const coreKey of ["fullName", "email", "phone", "resume"]) {
        if (!activeKeys.has(coreKey)) {
            throw new api_error_js_1.ApiError(400, `Core field "${coreKey}" must remain enabled in an active step so registrations and payments work properly.`);
        }
    }
    const updated = await career_assistance_form_config_model_js_1.CareerAssistanceFormConfig.findOneAndUpdate({ configKey: "default" }, {
        $set: {
            steps: normalizedSteps,
            updatedBy: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : null,
        },
    }, { upsert: true, new: true });
    await audit_log_model_js_1.AuditLog.create({
        userId: req.user?.userId,
        action: "CAREER_ASSISTANCE_FORM_CONFIG_UPDATED",
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.get("user-agent") || "Unknown",
        details: { stepCount: normalizedSteps.length },
    });
    res.status(200).json(new api_response_js_1.ApiResponse(200, { steps: updated.steps, updatedAt: updated.updatedAt }, "Career Assistance form steps & options saved."));
});
/**
 * POST /api/v1/admin/career-assistance/form-config/reset
 * Resets form steps back to the clean option-rich default structure.
 */
exports.resetCareerAssistanceAdminFormConfig = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const updated = await career_assistance_form_config_model_js_1.CareerAssistanceFormConfig.findOneAndUpdate({ configKey: "default" }, {
        $set: {
            steps: career_assistance_form_defaults_js_1.DEFAULT_CAREER_ASSISTANCE_STEPS,
            updatedBy: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : null,
        },
    }, { upsert: true, new: true });
    res.status(200).json(new api_response_js_1.ApiResponse(200, { steps: updated.steps, updatedAt: updated.updatedAt }, "Career Assistance form steps reset to defaults."));
});
