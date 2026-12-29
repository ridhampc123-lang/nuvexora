"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StudentFeeService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const student_model_js_1 = require("../models/student.model.js");
const student_fee_plan_model_js_1 = require("../models/student-fee-plan.model.js");
const student_fee_payment_model_js_1 = require("../models/student-fee-payment.model.js");
const student_fee_audit_log_model_js_1 = require("../models/student-fee-audit-log.model.js");
const student_notification_model_js_1 = require("../models/student-notification.model.js");
const razorpay_service_js_1 = require("./razorpay.service.js");
const api_error_js_1 = require("../utils/api-error.js");
function toPaise(amountInr) {
    const num = Number(amountInr);
    if (!Number.isFinite(num) || num < 0) {
        throw new api_error_js_1.ApiError(400, "Fee amount must be a valid non-negative number.");
    }
    return Math.round(num * 100);
}
function toInr(amountPaise) {
    return Math.round(amountPaise) / 100;
}
class StudentFeeService {
    static async logFeeAudit(params) {
        await student_fee_audit_log_model_js_1.StudentFeeAuditLog.create({
            studentId: new mongoose_1.default.Types.ObjectId(String(params.studentId)),
            feePlanId: params.feePlanId ? new mongoose_1.default.Types.ObjectId(String(params.feePlanId)) : undefined,
            actorUserId: params.actor?.userId && mongoose_1.default.Types.ObjectId.isValid(params.actor.userId)
                ? new mongoose_1.default.Types.ObjectId(params.actor.userId)
                : undefined,
            actorName: params.actor?.name || "System",
            actorRole: params.actor?.role || "SYSTEM",
            action: params.action,
            phaseId: params.phaseId,
            phaseTitle: params.phaseTitle,
            previousValue: params.previousValue,
            newValue: params.newValue,
            amountInr: params.amountInr,
            description: params.description,
            ipAddress: params.actor?.ipAddress || "127.0.0.1",
        });
    }
    /**
     * Authoritative integer-paise recalculation of a fee plan.
     * Guarantees zero floating-point drift or status mismatch.
     */
    static applyPlanRecalculation(plan) {
        // Normalize phase numbering and compute each phase's exact status
        plan.phases.forEach((phase, index) => {
            phase.phaseNumber = index + 1;
            phase.amountPaise = Math.max(0, Math.round(Number(phase.amountPaise || 0)));
            phase.amountInr = toInr(phase.amountPaise);
            phase.paidAmountPaise = Math.max(0, Math.round(Number(phase.paidAmountPaise || 0)));
            phase.paidAmountInr = toInr(phase.paidAmountPaise);
            if (phase.status === "waived") {
                return;
            }
            if (phase.amountPaise === 0) {
                phase.status = "paid";
            }
            else if (phase.paidAmountPaise >= phase.amountPaise) {
                phase.status = "paid";
                if (!phase.paidAt)
                    phase.paidAt = new Date();
            }
            else if (phase.paidAmountPaise > 0) {
                phase.status = "partially_paid";
            }
            else {
                phase.status = "pending";
            }
        });
        let totalPaise = 0;
        let paidPaise = 0;
        for (const phase of plan.phases) {
            paidPaise += phase.paidAmountPaise;
            if (phase.status !== "waived") {
                totalPaise += phase.amountPaise;
            }
        }
        plan.totalAmountPaise = totalPaise;
        plan.totalAmountInr = toInr(totalPaise);
        plan.paidAmountPaise = paidPaise;
        plan.paidAmountInr = toInr(paidPaise);
        plan.pendingAmountPaise = Math.max(0, totalPaise - paidPaise);
        plan.pendingAmountInr = toInr(plan.pendingAmountPaise);
        if (plan.phases.length === 0) {
            plan.status = "unassigned";
        }
        else if (totalPaise === 0) {
            plan.status = "paid";
        }
        else if (paidPaise > totalPaise) {
            plan.status = "overpaid";
        }
        else if (paidPaise === totalPaise) {
            plan.status = "paid";
        }
        else if (paidPaise > 0) {
            plan.status = "partially_paid";
        }
        else {
            plan.status = "pending";
        }
        return plan;
    }
    /**
     * Re-syncs phase paidAmountPaise directly from captured StudentFeePayment records.
     * This is the ultimate single source of truth against any drift.
     */
    static async syncPlanWithCapturedPayments(feePlanId) {
        const plan = await student_fee_plan_model_js_1.StudentFeePlan.findById(feePlanId);
        if (!plan)
            throw new api_error_js_1.ApiError(404, "Student fee plan not found.");
        const capturedAgg = await student_fee_payment_model_js_1.StudentFeePayment.aggregate([
            {
                $match: {
                    feePlanId: plan._id,
                    status: "captured",
                },
            },
            {
                $group: {
                    _id: "$phaseId",
                    totalPaidPaise: { $sum: "$amountPaise" },
                    lastPaidAt: { $max: "$capturedAt" },
                    lastPaymentId: { $last: "$_id" },
                },
            },
        ]);
        const aggMap = new Map();
        for (const row of capturedAgg) {
            aggMap.set(String(row._id), row);
        }
        for (const phase of plan.phases) {
            const rec = aggMap.get(String(phase._id));
            phase.paidAmountPaise = rec ? Math.round(rec.totalPaidPaise) : 0;
            phase.paidAmountInr = toInr(phase.paidAmountPaise);
            if (rec?.lastPaidAt)
                phase.paidAt = rec.lastPaidAt;
            if (rec?.lastPaymentId)
                phase.lastPaymentId = rec.lastPaymentId;
        }
        this.applyPlanRecalculation(plan);
        await plan.save();
        return plan;
    }
    /**
     * Creates an initial fee plan during student registration (or ensures one exists).
     */
    static async createInitialFeePlan(params) {
        const validPhases = (params.phases || [])
            .filter((p) => p && String(p.title || "").trim() && Number(p.amountInr) >= 0)
            .map((p, idx) => {
            const amountPaise = toPaise(Number(p.amountInr));
            return {
                _id: new mongoose_1.default.Types.ObjectId(),
                phaseNumber: idx + 1,
                title: String(p.title).trim(),
                description: String(p.description || "").trim(),
                amountPaise,
                amountInr: toInr(amountPaise),
                paidAmountPaise: 0,
                paidAmountInr: 0,
                dueDate: p.dueDate ? new Date(p.dueDate) : undefined,
                status: p.status === "waived" ? "waived" : "pending",
            };
        });
        if (validPhases.length === 0)
            return null;
        let plan = await student_fee_plan_model_js_1.StudentFeePlan.findOne({ studentId: params.studentId });
        if (plan) {
            return this.updateFeePlanPhases({
                studentId: params.studentId,
                phases: params.phases,
                notes: params.notes,
                actor: params.actor,
            });
        }
        plan = new student_fee_plan_model_js_1.StudentFeePlan({
            studentId: new mongoose_1.default.Types.ObjectId(String(params.studentId)),
            currency: "INR",
            notes: String(params.notes || "").trim(),
            phases: validPhases,
            createdBy: params.actor.userId && mongoose_1.default.Types.ObjectId.isValid(params.actor.userId)
                ? new mongoose_1.default.Types.ObjectId(params.actor.userId)
                : undefined,
            updatedBy: params.actor.userId && mongoose_1.default.Types.ObjectId.isValid(params.actor.userId)
                ? new mongoose_1.default.Types.ObjectId(params.actor.userId)
                : undefined,
        });
        this.applyPlanRecalculation(plan);
        await plan.save();
        await this.logFeeAudit({
            studentId: params.studentId,
            feePlanId: plan._id,
            actor: params.actor,
            action: "FEE_PLAN_CREATED",
            newValue: {
                totalAmountInr: plan.totalAmountInr,
                phases: plan.phases.map((ph) => ({
                    phaseNumber: ph.phaseNumber,
                    title: ph.title,
                    amountInr: ph.amountInr,
                    dueDate: ph.dueDate,
                })),
            },
            amountInr: plan.totalAmountInr,
            description: `Fee plan created with ${plan.phases.length} phase(s), total ₹${plan.totalAmountInr.toLocaleString("en-IN")}.`,
        });
        return plan;
    }
    /**
     * Admin updates student fee phases/prices after creation.
     * Prevents reducing a phase below its already paid amount and prevents deleting paid phases.
     * Writes detailed audit logs for every change!
     */
    static async updateFeePlanPhases(params) {
        const student = await student_model_js_1.Student.findById(params.studentId).select("_id name studentId");
        if (!student)
            throw new api_error_js_1.ApiError(404, "Student not found.");
        if (!Array.isArray(params.phases)) {
            throw new api_error_js_1.ApiError(400, "Phases must be an array.");
        }
        let plan = await student_fee_plan_model_js_1.StudentFeePlan.findOne({ studentId: student._id });
        if (!plan) {
            return this.createInitialFeePlan({
                studentId: student._id,
                phases: params.phases,
                notes: params.notes,
                actor: params.actor,
            });
        }
        const oldTotalInr = plan.totalAmountInr;
        const existingById = new Map();
        for (const ph of plan.phases) {
            existingById.set(String(ph._id), ph);
        }
        const keptIds = new Set();
        const nextPhases = [];
        const auditEntries = [];
        for (let i = 0; i < params.phases.length; i++) {
            const input = params.phases[i];
            const title = String(input.title || "").trim();
            if (!title) {
                throw new api_error_js_1.ApiError(400, `Phase #${i + 1} title is required.`);
            }
            const newAmountPaise = toPaise(Number(input.amountInr));
            const newAmountInr = toInr(newAmountPaise);
            const newDueDate = input.dueDate ? new Date(input.dueDate) : undefined;
            const newDescription = String(input.description || "").trim();
            if (input._id && existingById.has(String(input._id))) {
                const prev = existingById.get(String(input._id));
                keptIds.add(String(prev._id));
                const prevStatus = prev.status;
                const targetStatus = input.status === "waived"
                    ? "waived"
                    : prevStatus === "waived"
                        ? "pending"
                        : prevStatus;
                if (targetStatus !== "waived" && newAmountPaise < prev.paidAmountPaise) {
                    throw new api_error_js_1.ApiError(400, `Cannot lower "${title}" to ₹${newAmountInr.toLocaleString("en-IN")} because ₹${prev.paidAmountInr.toLocaleString("en-IN")} has already been paid.`);
                }
                const priceChanged = prev.amountPaise !== newAmountPaise;
                const titleChanged = prev.title !== title;
                const waivedChanged = prevStatus !== "waived" && targetStatus === "waived";
                const unwaivedChanged = prevStatus === "waived" && targetStatus !== "waived";
                if (priceChanged) {
                    auditEntries.push({
                        action: "FEE_PRICE_CHANGED",
                        phaseId: String(prev._id),
                        phaseTitle: title,
                        previousValue: { amountInr: prev.amountInr, title: prev.title },
                        newValue: { amountInr: newAmountInr, title, reason: params.reason || "" },
                        amountInr: newAmountInr,
                        description: `Changed "${title}" price from ₹${prev.amountInr.toLocaleString("en-IN")} to ₹${newAmountInr.toLocaleString("en-IN")}${params.reason ? ` (${params.reason})` : ""}.`,
                    });
                }
                else if (waivedChanged) {
                    auditEntries.push({
                        action: "PHASE_WAIVED",
                        phaseId: String(prev._id),
                        phaseTitle: title,
                        previousValue: { status: prevStatus, amountInr: prev.amountInr },
                        newValue: { status: "waived", reason: params.reason || "" },
                        amountInr: prev.amountInr,
                        description: `Waived fee phase "${title}" (₹${prev.amountInr.toLocaleString("en-IN")}).`,
                    });
                }
                else if (titleChanged || unwaivedChanged) {
                    auditEntries.push({
                        action: "PHASE_UPDATED",
                        phaseId: String(prev._id),
                        phaseTitle: title,
                        previousValue: { title: prev.title, dueDate: prev.dueDate, status: prevStatus },
                        newValue: { title, dueDate: newDueDate, status: targetStatus },
                        description: `Updated phase "${prev.title}" → "${title}".`,
                    });
                }
                nextPhases.push({
                    _id: prev._id,
                    phaseNumber: i + 1,
                    title,
                    description: newDescription,
                    amountPaise: newAmountPaise,
                    amountInr: newAmountInr,
                    paidAmountPaise: prev.paidAmountPaise,
                    paidAmountInr: prev.paidAmountInr,
                    dueDate: newDueDate,
                    status: targetStatus,
                    paidAt: prev.paidAt,
                    lastPaymentId: prev.lastPaymentId,
                });
            }
            else {
                const newPhaseId = new mongoose_1.default.Types.ObjectId();
                nextPhases.push({
                    _id: newPhaseId,
                    phaseNumber: i + 1,
                    title,
                    description: newDescription,
                    amountPaise: newAmountPaise,
                    amountInr: newAmountInr,
                    paidAmountPaise: 0,
                    paidAmountInr: 0,
                    dueDate: newDueDate,
                    status: input.status === "waived" ? "waived" : "pending",
                });
                auditEntries.push({
                    action: "PHASE_ADDED",
                    phaseId: String(newPhaseId),
                    phaseTitle: title,
                    newValue: { title, amountInr: newAmountInr, dueDate: newDueDate },
                    amountInr: newAmountInr,
                    description: `Added new phase "${title}" of ₹${newAmountInr.toLocaleString("en-IN")}.`,
                });
            }
        }
        // Check deleted phases
        for (const [oldId, oldPhase] of existingById.entries()) {
            if (!keptIds.has(oldId)) {
                if (oldPhase.paidAmountPaise > 0) {
                    throw new api_error_js_1.ApiError(400, `Cannot remove phase "${oldPhase.title}" because ₹${oldPhase.paidAmountInr.toLocaleString("en-IN")} has already been paid. Waive or adjust it instead.`);
                }
                auditEntries.push({
                    action: "PHASE_REMOVED",
                    phaseId: oldId,
                    phaseTitle: oldPhase.title,
                    previousValue: { title: oldPhase.title, amountInr: oldPhase.amountInr },
                    amountInr: oldPhase.amountInr,
                    description: `Removed unpaid phase "${oldPhase.title}" (₹${oldPhase.amountInr.toLocaleString("en-IN")}).`,
                });
            }
        }
        plan.phases = nextPhases;
        if (params.notes !== undefined)
            plan.notes = String(params.notes).trim();
        plan.updatedBy =
            params.actor.userId && mongoose_1.default.Types.ObjectId.isValid(params.actor.userId)
                ? new mongoose_1.default.Types.ObjectId(params.actor.userId)
                : undefined;
        this.applyPlanRecalculation(plan);
        await plan.save();
        // Write audit logs for each individual diff
        for (const entry of auditEntries) {
            await this.logFeeAudit({
                studentId: student._id,
                feePlanId: plan._id,
                actor: params.actor,
                ...entry,
            });
        }
        if (auditEntries.length === 0 && oldTotalInr !== plan.totalAmountInr) {
            await this.logFeeAudit({
                studentId: student._id,
                feePlanId: plan._id,
                actor: params.actor,
                action: "FEE_PRICE_CHANGED",
                previousValue: { totalAmountInr: oldTotalInr },
                newValue: { totalAmountInr: plan.totalAmountInr },
                amountInr: plan.totalAmountInr,
                description: `Total fee updated from ₹${oldTotalInr.toLocaleString("en-IN")} to ₹${plan.totalAmountInr.toLocaleString("en-IN")}.`,
            });
        }
        if (plan.pendingAmountPaise > 0) {
            await student_notification_model_js_1.StudentNotification.create({
                studentId: student._id,
                title: "Fee Schedule Updated",
                message: `Your fee schedule has been updated. Total fee: ₹${plan.totalAmountInr.toLocaleString("en-IN")}, Paid: ₹${plan.paidAmountInr.toLocaleString("en-IN")}, Pending: ₹${plan.pendingAmountInr.toLocaleString("en-IN")}.`,
                type: "general",
                link: "/student/fees",
            }).catch(() => { });
        }
        return plan;
    }
    /**
     * Admin records a manual/offline payment (UPI, Bank Transfer, Cash) against a phase.
     */
    static async recordManualPayment(params) {
        const student = await student_model_js_1.Student.findById(params.studentId);
        if (!student)
            throw new api_error_js_1.ApiError(404, "Student not found.");
        const plan = await student_fee_plan_model_js_1.StudentFeePlan.findOne({ studentId: student._id });
        if (!plan)
            throw new api_error_js_1.ApiError(404, "No fee plan found for this student.");
        const phase = plan.phases.find((p) => String(p._id) === String(params.phaseId));
        if (!phase)
            throw new api_error_js_1.ApiError(404, "Fee phase not found.");
        if (phase.status === "waived") {
            throw new api_error_js_1.ApiError(400, "Cannot record payment for a waived phase.");
        }
        const amountPaise = toPaise(Number(params.amountInr));
        if (amountPaise < 100) {
            throw new api_error_js_1.ApiError(400, "Minimum payment amount is ₹1.");
        }
        const remainingPaise = Math.max(0, phase.amountPaise - phase.paidAmountPaise);
        if (remainingPaise <= 0) {
            throw new api_error_js_1.ApiError(400, `Phase "${phase.title}" is already fully paid.`);
        }
        if (amountPaise > remainingPaise) {
            throw new api_error_js_1.ApiError(400, `Amount ₹${toInr(amountPaise).toLocaleString("en-IN")} exceeds remaining balance ₹${toInr(remainingPaise).toLocaleString("en-IN")} for "${phase.title}".`);
        }
        const payment = await student_fee_payment_model_js_1.StudentFeePayment.create({
            studentId: student._id,
            studentCode: student.studentId,
            studentName: student.name,
            studentEmail: student.email,
            feePlanId: plan._id,
            phaseId: phase._id,
            phaseNumber: phase.phaseNumber,
            phaseTitle: phase.title,
            paymentSource: "manual",
            referenceNumber: params.referenceNumber?.trim() || `MAN-${Date.now()}`,
            amountPaise,
            amountInr: toInr(amountPaise),
            currency: "INR",
            method: params.method || "bank_transfer",
            status: "captured",
            verificationStatus: "admin_recorded",
            capturedAt: new Date(),
            notes: params.notes?.trim() || "",
            recordedBy: params.actor.userId && mongoose_1.default.Types.ObjectId.isValid(params.actor.userId)
                ? new mongoose_1.default.Types.ObjectId(params.actor.userId)
                : undefined,
            recordedByName: params.actor.name || "Admin",
        });
        const updatedPlan = await this.syncPlanWithCapturedPayments(plan._id);
        await this.logFeeAudit({
            studentId: student._id,
            feePlanId: plan._id,
            actor: params.actor,
            action: "MANUAL_PAYMENT_RECORDED",
            phaseId: String(phase._id),
            phaseTitle: phase.title,
            newValue: {
                paymentId: String(payment._id),
                amountInr: payment.amountInr,
                method: payment.method,
                referenceNumber: payment.referenceNumber,
            },
            amountInr: payment.amountInr,
            description: `Admin recorded ₹${payment.amountInr.toLocaleString("en-IN")} (${payment.method}) for "${phase.title}". Ref: ${payment.referenceNumber}.`,
        });
        await student_notification_model_js_1.StudentNotification.create({
            studentId: student._id,
            title: "Fee Payment Recorded",
            message: `A payment of ₹${payment.amountInr.toLocaleString("en-IN")} for "${phase.title}" has been recorded. Remaining balance: ₹${updatedPlan.pendingAmountInr.toLocaleString("en-IN")}.`,
            type: "general",
            link: "/student/fees",
        }).catch(() => { });
        return { payment, feePlan: updatedPlan };
    }
    /**
     * Student creates an authoritative Razorpay order for the exact remaining balance of a phase.
     * NEVER accepts amount or currency from the client.
     */
    static async createStudentRazorpayOrder(params) {
        const student = await student_model_js_1.Student.findById(params.studentId);
        if (!student)
            throw new api_error_js_1.ApiError(404, "Student profile not found.");
        const plan = await student_fee_plan_model_js_1.StudentFeePlan.findOne({ studentId: student._id });
        if (!plan)
            throw new api_error_js_1.ApiError(404, "No fee plan has been assigned to your account yet.");
        const phase = plan.phases.find((p) => String(p._id) === String(params.phaseId));
        if (!phase)
            throw new api_error_js_1.ApiError(404, "Selected fee phase not found.");
        if (phase.status === "waived") {
            throw new api_error_js_1.ApiError(400, "This fee phase has been waived and does not require payment.");
        }
        const remainingPaise = Math.max(0, phase.amountPaise - phase.paidAmountPaise);
        if (remainingPaise < 100) {
            throw new api_error_js_1.ApiError(400, "This fee phase is already paid.");
        }
        const pubConfig = razorpay_service_js_1.RazorpayService.getPublicConfig();
        if (!pubConfig.configured || !pubConfig.keyId) {
            throw new api_error_js_1.ApiError(503, "Online payment gateway is currently unavailable. Please contact administration.");
        }
        const receipt = `FEE-${student.studentId}-${phase.phaseNumber}-${Date.now()}`.slice(0, 40);
        const order = await razorpay_service_js_1.RazorpayService.createDynamicOrder({
            amountPaise: remainingPaise,
            currency: "INR",
            receipt,
            notes: {
                purpose: "STUDENT_FEE_PAYMENT",
                studentId: String(student._id),
                studentCode: student.studentId,
                feePlanId: String(plan._id),
                phaseId: String(phase._id),
                phaseTitle: phase.title,
            },
        });
        const payment = await student_fee_payment_model_js_1.StudentFeePayment.create({
            studentId: student._id,
            studentCode: student.studentId,
            studentName: student.name,
            studentEmail: student.email,
            feePlanId: plan._id,
            phaseId: phase._id,
            phaseNumber: phase.phaseNumber,
            phaseTitle: phase.title,
            paymentSource: "razorpay",
            razorpayOrderId: order.id,
            amountPaise: remainingPaise,
            amountInr: toInr(remainingPaise),
            currency: "INR",
            status: "created",
            verificationStatus: "unverified",
        });
        await this.logFeeAudit({
            studentId: student._id,
            feePlanId: plan._id,
            actor: params.actor,
            action: "PAYMENT_ORDER_CREATED",
            phaseId: String(phase._id),
            phaseTitle: phase.title,
            amountInr: toInr(remainingPaise),
            newValue: { razorpayOrderId: order.id, amountInr: toInr(remainingPaise) },
            description: `Student initiated Razorpay payment order ${order.id} for "${phase.title}" (₹${toInr(remainingPaise).toLocaleString("en-IN")}).`,
        });
        return {
            keyId: pubConfig.keyId,
            orderId: order.id,
            amountPaise: remainingPaise,
            amountInr: toInr(remainingPaise),
            currency: "INR",
            paymentRecordId: String(payment._id),
            phaseTitle: phase.title,
            studentName: student.name,
            studentEmail: student.email,
            studentPhone: student.phone || "",
        };
    }
    /**
     * Verifies Razorpay checkout signature + authoritative API payment amount/order/status.
     * Idempotent: safe against double submissions.
     */
    static async verifyAndCaptureStudentRazorpayPayment(params) {
        const payment = await student_fee_payment_model_js_1.StudentFeePayment.findOne({
            razorpayOrderId: params.razorpayOrderId,
            studentId: params.studentId,
        });
        if (!payment) {
            throw new api_error_js_1.ApiError(404, "Payment order record not found for this student.");
        }
        // Idempotent return if already captured
        if (payment.status === "captured") {
            const feePlan = await student_fee_plan_model_js_1.StudentFeePlan.findById(payment.feePlanId);
            return { payment, feePlan, alreadyCaptured: true };
        }
        const validSig = razorpay_service_js_1.RazorpayService.verifyCheckoutSignature({
            razorpayOrderId: params.razorpayOrderId,
            razorpayPaymentId: params.razorpayPaymentId,
            razorpaySignature: params.razorpaySignature,
        });
        if (!validSig) {
            payment.status = "failed";
            payment.verificationStatus = "failed";
            payment.failedAt = new Date();
            payment.failureReason = "Invalid Razorpay payment signature.";
            await payment.save();
            await this.logFeeAudit({
                studentId: payment.studentId,
                feePlanId: payment.feePlanId,
                actor: params.actor,
                action: "PAYMENT_FAILED",
                phaseId: String(payment.phaseId),
                phaseTitle: payment.phaseTitle,
                amountInr: payment.amountInr,
                description: `Payment signature verification failed for order ${params.razorpayOrderId}.`,
            });
            throw new api_error_js_1.ApiError(400, "Payment verification failed: invalid signature.");
        }
        const verified = await razorpay_service_js_1.RazorpayService.fetchAndValidateDynamicPayment({
            paymentId: params.razorpayPaymentId,
            expectedOrderId: params.razorpayOrderId,
            expectedAmountPaise: payment.amountPaise,
            expectedCurrency: payment.currency,
        });
        payment.razorpayPaymentId = params.razorpayPaymentId;
        payment.method = verified.method;
        if (!verified.verified) {
            payment.status = verified.status === "authorized" ? "authorized" : "pending";
            payment.verificationStatus = "signature_verified";
            await payment.save();
            throw new api_error_js_1.ApiError(409, `Payment is currently "${verified.status}". It will reflect automatically once captured.`);
        }
        payment.status = "captured";
        payment.verificationStatus = "api_verified";
        payment.capturedAt = verified.capturedAt || new Date();
        await payment.save();
        const feePlan = await this.syncPlanWithCapturedPayments(payment.feePlanId);
        await this.logFeeAudit({
            studentId: payment.studentId,
            feePlanId: payment.feePlanId,
            actor: params.actor,
            action: "PAYMENT_CAPTURED",
            phaseId: String(payment.phaseId),
            phaseTitle: payment.phaseTitle,
            amountInr: payment.amountInr,
            newValue: {
                razorpayOrderId: payment.razorpayOrderId,
                razorpayPaymentId: payment.razorpayPaymentId,
                method: payment.method,
                amountInr: payment.amountInr,
            },
            description: `Online payment of ₹${payment.amountInr.toLocaleString("en-IN")} captured for "${payment.phaseTitle}" (${payment.razorpayPaymentId}).`,
        });
        await student_notification_model_js_1.StudentNotification.create({
            studentId: payment.studentId,
            title: "Fee Payment Successful",
            message: `Thank you! Your payment of ₹${payment.amountInr.toLocaleString("en-IN")} for "${payment.phaseTitle}" is confirmed. Remaining balance: ₹${feePlan.pendingAmountInr.toLocaleString("en-IN")}.`,
            type: "general",
            link: "/student/fees",
        }).catch(() => { });
        return { payment, feePlan, alreadyCaptured: false };
    }
    static async recordStudentPaymentFailure(params) {
        const payment = await student_fee_payment_model_js_1.StudentFeePayment.findOne({
            razorpayOrderId: params.razorpayOrderId,
            studentId: params.studentId,
        });
        if (!payment || payment.status === "captured")
            return payment;
        payment.status = params.status;
        payment.failedAt = new Date();
        payment.failureReason = (params.reason || `Payment ${params.status} by user`).slice(0, 500);
        await payment.save();
        await this.logFeeAudit({
            studentId: payment.studentId,
            feePlanId: payment.feePlanId,
            actor: params.actor,
            action: "PAYMENT_FAILED",
            phaseId: String(payment.phaseId),
            phaseTitle: payment.phaseTitle,
            amountInr: payment.amountInr,
            description: `Payment ${params.status} for "${payment.phaseTitle}" (${params.razorpayOrderId}): ${payment.failureReason}`,
        });
        return payment;
    }
    /**
     * Admin reconciliation for stuck Razorpay orders.
     */
    static async reconcileStudentPayment(paymentId, actor) {
        const payment = await student_fee_payment_model_js_1.StudentFeePayment.findById(paymentId);
        if (!payment)
            throw new api_error_js_1.ApiError(404, "Payment record not found.");
        if (payment.paymentSource !== "razorpay" || !payment.razorpayOrderId) {
            throw new api_error_js_1.ApiError(400, "Only Razorpay orders can be reconciled.");
        }
        if (payment.status === "captured") {
            return { reconciled: true, alreadyCaptured: true, payment };
        }
        const client = razorpay_service_js_1.RazorpayService.getClient();
        const orderPayments = await client.orders.fetchPayments(payment.razorpayOrderId);
        const items = orderPayments?.items || [];
        const captured = items.find((p) => String(p.status).toLowerCase() === "captured" &&
            Number(p.amount) === payment.amountPaise &&
            String(p.currency).toUpperCase() === payment.currency);
        if (!captured) {
            return { reconciled: false, payment };
        }
        payment.razorpayPaymentId = captured.id;
        payment.method = captured.method;
        payment.status = "captured";
        payment.verificationStatus = "api_verified";
        payment.capturedAt = captured.created_at
            ? new Date(Number(captured.created_at) * 1000)
            : new Date();
        await payment.save();
        const feePlan = await this.syncPlanWithCapturedPayments(payment.feePlanId);
        await this.logFeeAudit({
            studentId: payment.studentId,
            feePlanId: payment.feePlanId,
            actor,
            action: "PAYMENT_RECONCILED",
            phaseId: String(payment.phaseId),
            phaseTitle: payment.phaseTitle,
            amountInr: payment.amountInr,
            newValue: { razorpayPaymentId: captured.id, amountInr: payment.amountInr },
            description: `Reconciled captured payment ${captured.id} (₹${payment.amountInr.toLocaleString("en-IN")}) for "${payment.phaseTitle}".`,
        });
        return { reconciled: true, payment, feePlan };
    }
}
exports.StudentFeeService = StudentFeeService;
