"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordMyStudentFeePaymentFailure = exports.verifyMyStudentFeePayment = exports.createMyStudentFeeOrder = exports.getMyStudentFees = exports.listAdminStudentFeePayments = exports.reconcileAdminStudentFeePayment = exports.getAdminStudentFeeAuditLogs = exports.recordAdminStudentManualPayment = exports.updateAdminStudentFeePlan = exports.getAdminStudentFeeDetails = void 0;
const async_handler_js_1 = require("../utils/async-handler.js");
const api_error_js_1 = require("../utils/api-error.js");
const api_response_js_1 = require("../utils/api-response.js");
const student_model_js_1 = require("../models/student.model.js");
const student_fee_plan_model_js_1 = require("../models/student-fee-plan.model.js");
const student_fee_payment_model_js_1 = require("../models/student-fee-payment.model.js");
const student_fee_audit_log_model_js_1 = require("../models/student-fee-audit-log.model.js");
const student_fee_service_js_1 = require("../services/student-fee.service.js");
const index_js_1 = require("../socket/index.js");
function emitFeeUpdate() {
    try {
        (0, index_js_1.getIO)().to("admin_room").emit("dashboard_update", { type: "student_fee_update" });
    }
    catch { }
}
// ==================== ADMIN ENDPOINTS ====================
exports.getAdminStudentFeeDetails = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const studentId = String(req.params.id);
    const student = await student_model_js_1.Student.findById(studentId).select("_id name studentId email").lean();
    if (!student)
        throw new api_error_js_1.ApiError(404, "Student not found.");
    const [feePlan, payments, auditLogs] = await Promise.all([
        student_fee_plan_model_js_1.StudentFeePlan.findOne({ studentId }).lean(),
        student_fee_payment_model_js_1.StudentFeePayment.find({ studentId }).sort({ createdAt: -1 }).lean(),
        student_fee_audit_log_model_js_1.StudentFeeAuditLog.find({ studentId }).sort({ createdAt: -1 }).limit(100).lean(),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        student,
        feePlan: feePlan || null,
        payments,
        auditLogs,
    }, "Student fee details retrieved"));
});
exports.updateAdminStudentFeePlan = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const studentId = String(req.params.id);
    const { phases, notes, reason } = req.body;
    if (!Array.isArray(phases)) {
        throw new api_error_js_1.ApiError(400, "Phases array is required.");
    }
    const updatedPlan = await student_fee_service_js_1.StudentFeeService.updateFeePlanPhases({
        studentId,
        phases,
        notes,
        reason,
        actor: {
            userId: req.user?.userId,
            name: req.user?.name || req.user?.email || "Admin",
            role: req.user?.role || "ADMIN",
            ipAddress: req.ip,
        },
    });
    emitFeeUpdate();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { feePlan: updatedPlan }, "Student fee plan updated successfully"));
});
exports.recordAdminStudentManualPayment = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const studentId = String(req.params.id);
    const { phaseId, amountInr, method, referenceNumber, notes } = req.body;
    if (!phaseId || !amountInr) {
        throw new api_error_js_1.ApiError(400, "phaseId and amountInr are required.");
    }
    const result = await student_fee_service_js_1.StudentFeeService.recordManualPayment({
        studentId,
        phaseId,
        amountInr: Number(amountInr),
        method: method || "bank_transfer",
        referenceNumber,
        notes,
        actor: {
            userId: req.user?.userId,
            name: req.user?.name || req.user?.email || "Admin",
            role: req.user?.role || "ADMIN",
            ipAddress: req.ip,
        },
    });
    emitFeeUpdate();
    return res.status(201).json(new api_response_js_1.ApiResponse(201, result, "Manual fee payment recorded successfully"));
});
exports.getAdminStudentFeeAuditLogs = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const studentId = String(req.params.id);
    const student = await student_model_js_1.Student.findById(studentId).select("_id name studentId email").lean();
    if (!student)
        throw new api_error_js_1.ApiError(404, "Student not found.");
    const auditLogs = await student_fee_audit_log_model_js_1.StudentFeeAuditLog.find({ studentId })
        .sort({ createdAt: -1 })
        .limit(200)
        .lean();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { student, auditLogs }, "Student fee audit logs retrieved"));
});
exports.reconcileAdminStudentFeePayment = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const paymentId = String(req.params.paymentId);
    const result = await student_fee_service_js_1.StudentFeeService.reconcileStudentPayment(paymentId, {
        userId: req.user?.userId,
        name: req.user?.name || req.user?.email || "Admin",
        role: req.user?.role || "ADMIN",
        ipAddress: req.ip,
    });
    emitFeeUpdate();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, result, result.reconciled
        ? "Payment reconciled and fee balance updated."
        : "Checked Razorpay: no captured payment found yet."));
});
exports.listAdminStudentFeePayments = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const [payments, summaryAgg, planSummaryAgg] = await Promise.all([
        student_fee_payment_model_js_1.StudentFeePayment.find({})
            .sort({ createdAt: -1 })
            .limit(200)
            .lean(),
        student_fee_payment_model_js_1.StudentFeePayment.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    totalPaise: { $sum: "$amountPaise" },
                },
            },
        ]),
        student_fee_plan_model_js_1.StudentFeePlan.aggregate([
            {
                $group: {
                    _id: null,
                    totalAssignedPaise: { $sum: "$totalAmountPaise" },
                    totalPaidPaise: { $sum: "$paidAmountPaise" },
                    totalPendingPaise: { $sum: "$pendingAmountPaise" },
                    studentsWithPlan: { $sum: 1 },
                },
            },
        ]),
    ]);
    const capturedRow = summaryAgg.find((r) => r._id === "captured");
    const planSummary = planSummaryAgg[0] || {
        totalAssignedPaise: 0,
        totalPaidPaise: 0,
        totalPendingPaise: 0,
        studentsWithPlan: 0,
    };
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        payments,
        summary: {
            collectedInr: Math.round((capturedRow?.totalPaise || 0) / 100),
            capturedCount: capturedRow?.count || 0,
            totalAssignedInr: Math.round(planSummary.totalAssignedPaise / 100),
            totalPendingInr: Math.round(planSummary.totalPendingPaise / 100),
            studentsWithPlan: planSummary.studentsWithPlan,
        },
    }, "Student fee payments retrieved"));
});
// ==================== STUDENT PORTAL ENDPOINTS ====================
async function getStudentProfileByUserId(userId) {
    const student = await student_model_js_1.Student.findOne({ userId })
        .select("_id studentId name email phone status")
        .lean();
    if (!student) {
        throw new api_error_js_1.ApiError(404, "Student profile not found for this account.");
    }
    return student;
}
exports.getMyStudentFees = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await getStudentProfileByUserId(req.user.userId);
    const [feePlan, payments] = await Promise.all([
        student_fee_plan_model_js_1.StudentFeePlan.findOne({ studentId: student._id }).lean(),
        student_fee_payment_model_js_1.StudentFeePayment.find({ studentId: student._id })
            .sort({ createdAt: -1 })
            .lean(),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        student: {
            studentId: student.studentId,
            name: student.name,
            email: student.email,
        },
        feePlan: feePlan || null,
        payments,
    }, "Student fees retrieved"));
});
exports.createMyStudentFeeOrder = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await getStudentProfileByUserId(req.user.userId);
    const { phaseId } = req.body;
    if (!phaseId)
        throw new api_error_js_1.ApiError(400, "phaseId is required.");
    const orderData = await student_fee_service_js_1.StudentFeeService.createStudentRazorpayOrder({
        studentId: String(student._id),
        phaseId: String(phaseId),
        actor: {
            userId: req.user?.userId,
            name: student.name,
            role: "STUDENT",
            ipAddress: req.ip,
        },
    });
    return res.status(201).json(new api_response_js_1.ApiResponse(201, orderData, "Payment order created successfully"));
});
exports.verifyMyStudentFeePayment = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await getStudentProfileByUserId(req.user.userId);
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        throw new api_error_js_1.ApiError(400, "razorpayOrderId, razorpayPaymentId, and razorpaySignature are required.");
    }
    const result = await student_fee_service_js_1.StudentFeeService.verifyAndCaptureStudentRazorpayPayment({
        studentId: String(student._id),
        razorpayOrderId: String(razorpayOrderId),
        razorpayPaymentId: String(razorpayPaymentId),
        razorpaySignature: String(razorpaySignature),
        actor: {
            userId: req.user?.userId,
            name: student.name,
            role: "STUDENT",
            ipAddress: req.ip,
        },
    });
    emitFeeUpdate();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, result, "Fee payment verified and recorded successfully!"));
});
exports.recordMyStudentFeePaymentFailure = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const student = await getStudentProfileByUserId(req.user.userId);
    const { razorpayOrderId, reason, status } = req.body;
    if (!razorpayOrderId)
        throw new api_error_js_1.ApiError(400, "razorpayOrderId is required.");
    await student_fee_service_js_1.StudentFeeService.recordStudentPaymentFailure({
        studentId: String(student._id),
        razorpayOrderId: String(razorpayOrderId),
        reason,
        status: status === "cancelled" ? "cancelled" : "failed",
        actor: {
            userId: req.user?.userId,
            name: student.name,
            role: "STUDENT",
            ipAddress: req.ip,
        },
    });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, null, "Payment failure recorded"));
});
