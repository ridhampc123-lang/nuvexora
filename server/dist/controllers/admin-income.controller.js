"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAdminIncomeOverview = void 0;
const async_handler_js_1 = require("../utils/async-handler.js");
const api_response_js_1 = require("../utils/api-response.js");
const payment_model_js_1 = require("../models/payment.model.js");
const certificate_payment_model_js_1 = require("../models/certificate-payment.model.js");
const career_assistance_payment_model_js_1 = require("../models/career-assistance-payment.model.js");
const student_fee_payment_model_js_1 = require("../models/student-fee-payment.model.js");
const student_fee_plan_model_js_1 = require("../models/student-fee-plan.model.js");
/**
 * GET /api/v1/admin/income-overview
 * Unified, authoritative income summary across ALL revenue streams:
 * 1. Client / Project Payments
 * 2. Certificate Generation Payments (gross - refunded = net)
 * 3. Career Guidance / Assistance Payments (captured - refunded = net)
 * 4. Student Portal Fee Payments (Razorpay + Manual + pending dues)
 */
exports.getAdminIncomeOverview = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const [clientPayAgg, certPayAgg, careerPayAgg, studentFeePayAgg, studentFeePlanAgg, recentClientPayments, recentCertPayments, recentCareerPayments, recentStudentPayments,] = await Promise.all([
        payment_model_js_1.Payment.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    totalInr: { $sum: "$amount" },
                },
            },
        ]),
        certificate_payment_model_js_1.CertificatePayment.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    totalPaise: { $sum: "$amountPaise" },
                    refundedPaise: { $sum: { $ifNull: ["$refundAmountPaise", 0] } },
                },
            },
        ]),
        career_assistance_payment_model_js_1.CareerAssistancePayment.aggregate([
            {
                $group: {
                    _id: "$paymentStatus",
                    count: { $sum: 1 },
                    totalPaise: { $sum: "$amount" },
                    refundedPaise: { $sum: { $ifNull: ["$refundAmount", 0] } },
                },
            },
        ]),
        student_fee_payment_model_js_1.StudentFeePayment.aggregate([
            {
                $match: { status: "captured" },
            },
            {
                $group: {
                    _id: "$paymentSource",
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
                    studentCount: { $sum: 1 },
                },
            },
        ]),
        payment_model_js_1.Payment.find({ status: "completed" })
            .populate("clientId", "name company")
            .sort({ createdAt: -1 })
            .limit(10)
            .lean(),
        certificate_payment_model_js_1.CertificatePayment.find({ status: { $in: ["captured", "partially_refunded", "refunded"] } })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean(),
        career_assistance_payment_model_js_1.CareerAssistancePayment.find({ paymentStatus: { $in: ["CAPTURED", "REFUNDED"] } })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean(),
        student_fee_payment_model_js_1.StudentFeePayment.find({ status: "captured" })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean(),
    ]);
    // 1. Client Payments
    let clientCollectedInr = 0;
    let clientCompletedCount = 0;
    for (const row of clientPayAgg) {
        if (row._id === "completed") {
            clientCollectedInr += Number(row.totalInr || 0);
            clientCompletedCount += row.count;
        }
    }
    // 2. Certificate Payments
    let certGrossPaise = 0;
    let certRefundPaise = 0;
    let certCount = 0;
    let certPendingCount = 0;
    for (const row of certPayAgg) {
        if (row._id === "captured") {
            certGrossPaise += Number(row.totalPaise || 0);
            certCount += row.count;
        }
        else if (row._id === "refunded" || row._id === "partially_refunded") {
            certGrossPaise += Number(row.totalPaise || 0);
            certRefundPaise += Number(row.refundedPaise || row.totalPaise || 0);
            certCount += row.count;
        }
        else if (row._id === "created" || row._id === "pending" || row._id === "authorized") {
            certPendingCount += row.count;
        }
    }
    const certNetInr = Math.round(Math.max(0, certGrossPaise - certRefundPaise) / 100);
    const certGrossInr = Math.round(certGrossPaise / 100);
    const certRefundInr = Math.round(certRefundPaise / 100);
    // 3. Career Guidance Payments
    let careerGrossPaise = 0;
    let careerRefundPaise = 0;
    let careerCount = 0;
    let careerPendingCount = 0;
    for (const row of careerPayAgg) {
        if (row._id === "CAPTURED") {
            careerGrossPaise += Number(row.totalPaise || 0);
            careerCount += row.count;
        }
        else if (row._id === "REFUNDED") {
            careerGrossPaise += Number(row.totalPaise || 0);
            careerRefundPaise += Number(row.refundedPaise || row.totalPaise || 0);
            careerCount += row.count;
        }
        else if (row._id === "ORDER_CREATED" || row._id === "PENDING" || row._id === "AUTHORIZED") {
            careerPendingCount += row.count;
        }
    }
    const careerNetInr = Math.round(Math.max(0, careerGrossPaise - careerRefundPaise) / 100);
    const careerGrossInr = Math.round(careerGrossPaise / 100);
    const careerRefundInr = Math.round(careerRefundPaise / 100);
    // 4. Student Fee Payments
    let studentRazorpayPaise = 0;
    let studentManualPaise = 0;
    let studentPaymentCount = 0;
    for (const row of studentFeePayAgg) {
        if (row._id === "razorpay") {
            studentRazorpayPaise += Number(row.totalPaise || 0);
        }
        else if (row._id === "manual") {
            studentManualPaise += Number(row.totalPaise || 0);
        }
        studentPaymentCount += row.count;
    }
    const studentNetInr = Math.round((studentRazorpayPaise + studentManualPaise) / 100);
    const planTotals = studentFeePlanAgg[0] || {
        totalAssignedPaise: 0,
        totalPaidPaise: 0,
        totalPendingPaise: 0,
        studentCount: 0,
    };
    const totalCombinedIncomeInr = clientCollectedInr + certNetInr + careerNetInr + studentNetInr;
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        totalCombinedIncomeInr,
        sources: {
            clientPayments: {
                label: "Client & Project Payments",
                netIncomeInr: clientCollectedInr,
                count: clientCompletedCount,
            },
            certificates: {
                label: "Certificate Income",
                grossIncomeInr: certGrossInr,
                refundedInr: certRefundInr,
                netIncomeInr: certNetInr,
                count: certCount,
                pendingCount: certPendingCount,
            },
            careerGuidance: {
                label: "Career Guidance Income",
                grossIncomeInr: careerGrossInr,
                refundedInr: careerRefundInr,
                netIncomeInr: careerNetInr,
                count: careerCount,
                pendingCount: careerPendingCount,
            },
            studentFees: {
                label: "Student Fee Income",
                netIncomeInr: studentNetInr,
                razorpayInr: Math.round(studentRazorpayPaise / 100),
                manualInr: Math.round(studentManualPaise / 100),
                pendingDuesInr: Math.round(planTotals.totalPendingPaise / 100),
                totalAssignedInr: Math.round(planTotals.totalAssignedPaise / 100),
                studentsWithPlan: planTotals.studentCount,
                count: studentPaymentCount,
            },
        },
        recent: {
            clientPayments: recentClientPayments,
            certificates: recentCertPayments,
            careerGuidance: recentCareerPayments,
            studentFees: recentStudentPayments,
        },
    }, "Unified admin income overview retrieved"));
});
