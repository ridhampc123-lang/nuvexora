import { Response } from "express";
import { AuthenticatedRequest } from "../types/index.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { Student } from "../models/student.model.js";
import { StudentFeePlan } from "../models/student-fee-plan.model.js";
import { StudentFeePayment } from "../models/student-fee-payment.model.js";
import { StudentFeeAuditLog } from "../models/student-fee-audit-log.model.js";
import { StudentFeeService } from "../services/student-fee.service.js";
import { getIO } from "../socket/index.js";

function emitFeeUpdate() {
  try {
    getIO().to("admin_room").emit("dashboard_update", { type: "student_fee_update" });
  } catch {}
}

// ==================== ADMIN ENDPOINTS ====================

export const getAdminStudentFeeDetails = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.id);
    const student = await Student.findById(studentId).select("_id name studentId email").lean();
    if (!student) throw new ApiError(404, "Student not found.");

    const [feePlan, payments, auditLogs] = await Promise.all([
      StudentFeePlan.findOne({ studentId }).lean(),
      StudentFeePayment.find({ studentId }).sort({ createdAt: -1 }).lean(),
      StudentFeeAuditLog.find({ studentId }).sort({ createdAt: -1 }).limit(100).lean(),
    ]);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          student,
          feePlan: feePlan || null,
          payments,
          auditLogs,
        },
        "Student fee details retrieved"
      )
    );
  }
);

export const updateAdminStudentFeePlan = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.id);
    const { phases, notes, reason } = req.body;

    if (!Array.isArray(phases)) {
      throw new ApiError(400, "Phases array is required.");
    }

    const updatedPlan = await StudentFeeService.updateFeePlanPhases({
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

    return res.status(200).json(
      new ApiResponse(200, { feePlan: updatedPlan }, "Student fee plan updated successfully")
    );
  }
);

export const recordAdminStudentManualPayment = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.id);
    const { phaseId, amountInr, method, referenceNumber, notes } = req.body;

    if (!phaseId || !amountInr) {
      throw new ApiError(400, "phaseId and amountInr are required.");
    }

    const result = await StudentFeeService.recordManualPayment({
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

    return res.status(201).json(
      new ApiResponse(201, result, "Manual fee payment recorded successfully")
    );
  }
);

export const getAdminStudentFeeAuditLogs = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.id);
    const student = await Student.findById(studentId).select("_id name studentId email").lean();
    if (!student) throw new ApiError(404, "Student not found.");

    const auditLogs = await StudentFeeAuditLog.find({ studentId })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    return res.status(200).json(
      new ApiResponse(200, { student, auditLogs }, "Student fee audit logs retrieved")
    );
  }
);

export const reconcileAdminStudentFeePayment = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const paymentId = String(req.params.paymentId);
    const result = await StudentFeeService.reconcileStudentPayment(paymentId, {
      userId: req.user?.userId,
      name: req.user?.name || req.user?.email || "Admin",
      role: req.user?.role || "ADMIN",
      ipAddress: req.ip,
    });

    emitFeeUpdate();

    return res.status(200).json(
      new ApiResponse(
        200,
        result,
        result.reconciled
          ? "Payment reconciled and fee balance updated."
          : "Checked Razorpay: no captured payment found yet."
      )
    );
  }
);

export const listAdminStudentFeePayments = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const [payments, summaryAgg, planSummaryAgg] = await Promise.all([
      StudentFeePayment.find({})
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
      StudentFeePayment.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            totalPaise: { $sum: "$amountPaise" },
          },
        },
      ]),
      StudentFeePlan.aggregate([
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

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          payments,
          summary: {
            collectedInr: Math.round((capturedRow?.totalPaise || 0) / 100),
            capturedCount: capturedRow?.count || 0,
            totalAssignedInr: Math.round(planSummary.totalAssignedPaise / 100),
            totalPendingInr: Math.round(planSummary.totalPendingPaise / 100),
            studentsWithPlan: planSummary.studentsWithPlan,
          },
        },
        "Student fee payments retrieved"
      )
    );
  }
);

// ==================== STUDENT PORTAL ENDPOINTS ====================

async function getStudentProfileByUserId(userId: string) {
  const student = await Student.findOne({ userId })
    .select("_id studentId name email phone status")
    .lean();
  if (!student) {
    throw new ApiError(404, "Student profile not found for this account.");
  }
  return student;
}

export const getMyStudentFees = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await getStudentProfileByUserId(req.user!.userId);
    const [feePlan, payments] = await Promise.all([
      StudentFeePlan.findOne({ studentId: student._id }).lean(),
      StudentFeePayment.find({ studentId: student._id })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          student: {
            studentId: student.studentId,
            name: student.name,
            email: student.email,
          },
          feePlan: feePlan || null,
          payments,
        },
        "Student fees retrieved"
      )
    );
  }
);

export const createMyStudentFeeOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await getStudentProfileByUserId(req.user!.userId);
    const { phaseId } = req.body;
    if (!phaseId) throw new ApiError(400, "phaseId is required.");

    const orderData = await StudentFeeService.createStudentRazorpayOrder({
      studentId: String(student._id),
      phaseId: String(phaseId),
      actor: {
        userId: req.user?.userId,
        name: student.name,
        role: "STUDENT",
        ipAddress: req.ip,
      },
    });

    return res.status(201).json(
      new ApiResponse(201, orderData, "Payment order created successfully")
    );
  }
);

export const verifyMyStudentFeePayment = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await getStudentProfileByUserId(req.user!.userId);
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      throw new ApiError(
        400,
        "razorpayOrderId, razorpayPaymentId, and razorpaySignature are required."
      );
    }

    const result = await StudentFeeService.verifyAndCaptureStudentRazorpayPayment({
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

    return res.status(200).json(
      new ApiResponse(200, result, "Fee payment verified and recorded successfully!")
    );
  }
);

export const recordMyStudentFeePaymentFailure = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const student = await getStudentProfileByUserId(req.user!.userId);
    const { razorpayOrderId, reason, status } = req.body;
    if (!razorpayOrderId) throw new ApiError(400, "razorpayOrderId is required.");

    await StudentFeeService.recordStudentPaymentFailure({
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

    return res.status(200).json(new ApiResponse(200, null, "Payment failure recorded"));
  }
);
