"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.listAdminAuditLogs = exports.reviewAdminCorrectionRequest = exports.listAdminCorrectionRequests = exports.reconcileAdminPayment = exports.initiateAdminRefund = exports.listAdminPayments = exports.adminRevokeCertificate = exports.adminIssueOrRegenerateCertificate = exports.downloadAdminCertificatePdf = exports.downloadAdminSupportingDoc = exports.getAdminApplicationDetail = exports.listAdminApplications = exports.createAdminTerms = exports.listAdminTerms = exports.updateAdminTemplate = exports.createAdminTemplate = exports.listAdminTemplates = exports.updateAdminService = exports.createAdminService = exports.listAdminServices = exports.updateAdminCategory = exports.createAdminCategory = exports.listAdminCategories = exports.exportCertificateReportExcel = exports.getCertificateFinancialReports = exports.getCertificateDashboardStats = void 0;
const fs_1 = __importDefault(require("fs"));
const mongoose_1 = __importDefault(require("mongoose"));
const XLSX = __importStar(require("xlsx"));
const certificate_category_model_js_1 = require("../models/certificate-category.model.js");
const certificate_service_model_js_1 = require("../models/certificate-service.model.js");
const certificate_template_model_js_1 = require("../models/certificate-template.model.js");
const certificate_terms_version_model_js_1 = require("../models/certificate-terms-version.model.js");
const certificate_application_model_js_1 = require("../models/certificate-application.model.js");
const certificate_payment_model_js_1 = require("../models/certificate-payment.model.js");
const certificate_model_js_1 = require("../models/certificate.model.js");
const certificate_audit_log_model_js_1 = require("../models/certificate-audit-log.model.js");
const certificate_webhook_event_model_js_1 = require("../models/certificate-webhook-event.model.js");
const certificate_correction_request_model_js_1 = require("../models/certificate-correction-request.model.js");
const certificate_storage_helper_js_1 = require("../helpers/certificate-storage.helper.js");
const certificate_validation_js_1 = require("../validations/certificate.validation.js");
const certificate_issuance_service_js_1 = require("../services/certificate-issuance.service.js");
const razorpay_service_js_1 = require("../services/razorpay.service.js");
const email_service_js_1 = require("../services/email.service.js");
const api_error_js_1 = require("../utils/api-error.js");
const api_response_js_1 = require("../utils/api-response.js");
const async_handler_js_1 = require("../utils/async-handler.js");
function slugify(str) {
    return str
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
}
async function logAdminAction(req, action, entityType, entityId, description, metadata) {
    await certificate_audit_log_model_js_1.CertificateAuditLog.create({
        actorId: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined,
        actorRole: req.user?.role || "ADMIN",
        actorEmail: req.user?.email,
        action,
        entityType,
        entityId,
        description,
        metadata,
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.headers["user-agent"] || "Unknown",
    });
}
// ==================== DASHBOARD & FINANCIAL REPORTS ====================
exports.getCertificateDashboardStats = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const [totalApplications, pendingApplications, generationFailures, totalCertificatesIssued, certificatesRevoked, paymentAgg,] = await Promise.all([
        certificate_application_model_js_1.CertificateApplication.countDocuments({ isDeleted: false }),
        certificate_application_model_js_1.CertificateApplication.countDocuments({
            isDeleted: false,
            status: { $in: ["submitted", "payment_pending", "paid", "generation_pending"] },
        }),
        certificate_application_model_js_1.CertificateApplication.countDocuments({ isDeleted: false, status: "generation_failed" }),
        certificate_model_js_1.Certificate.countDocuments({}),
        certificate_model_js_1.Certificate.countDocuments({ status: "revoked" }),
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
    ]);
    let successfulPayments = 0;
    let failedPayments = 0;
    let pendingPayments = 0;
    let grossRevenuePaise = 0;
    let refundAmountPaise = 0;
    for (const row of paymentAgg) {
        if (row._id === "captured") {
            successfulPayments += row.count;
            grossRevenuePaise += row.totalPaise;
        }
        else if (row._id === "refunded" || row._id === "partially_refunded") {
            successfulPayments += row.count;
            grossRevenuePaise += row.totalPaise;
            refundAmountPaise += row.refundedPaise || row.totalPaise;
        }
        else if (row._id === "failed" || row._id === "cancelled") {
            failedPayments += row.count;
        }
        else {
            pendingPayments += row.count;
        }
    }
    const netRevenuePaise = Math.max(0, grossRevenuePaise - refundAmountPaise);
    res.status(200).json(new api_response_js_1.ApiResponse(200, {
        totalApplications,
        totalCertificatesIssued,
        pendingApplications,
        successfulPayments,
        failedPayments,
        pendingPayments,
        grossRevenuePaise,
        grossRevenueInr: Math.round(grossRevenuePaise / 100),
        refundAmountPaise,
        refundAmountInr: Math.round(refundAmountPaise / 100),
        netRevenuePaise,
        netRevenueInr: Math.round(netRevenuePaise / 100),
        certificatesRevoked,
        generationFailures,
    }, "Certificate dashboard statistics retrieved"));
});
exports.getCertificateFinancialReports = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const [byCategory, byCourse, byDuration, byDate] = await Promise.all([
        certificate_application_model_js_1.CertificateApplication.aggregate([
            { $match: { isDeleted: false, paymentStatus: { $in: ["captured", "refunded", "partially_refunded"] } } },
            {
                $group: {
                    _id: "$priceSnapshot.categoryName",
                    count: { $sum: 1 },
                    totalPaise: { $sum: "$priceSnapshot.totalPaise" },
                },
            },
            { $sort: { totalPaise: -1 } },
        ]),
        certificate_application_model_js_1.CertificateApplication.aggregate([
            { $match: { isDeleted: false, paymentStatus: { $in: ["captured", "refunded", "partially_refunded"] } } },
            {
                $group: {
                    _id: "$courseName",
                    count: { $sum: 1 },
                    totalPaise: { $sum: "$priceSnapshot.totalPaise" },
                },
            },
            { $sort: { totalPaise: -1 } },
        ]),
        certificate_application_model_js_1.CertificateApplication.aggregate([
            { $match: { isDeleted: false, paymentStatus: { $in: ["captured", "refunded", "partially_refunded"] } } },
            {
                $group: {
                    _id: "$durationLabel",
                    count: { $sum: 1 },
                    totalPaise: { $sum: "$priceSnapshot.totalPaise" },
                },
            },
            { $sort: { totalPaise: -1 } },
        ]),
        certificate_payment_model_js_1.CertificatePayment.aggregate([
            { $match: { status: { $in: ["captured", "refunded", "partially_refunded"] } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 },
                    totalPaise: { $sum: "$amountPaise" },
                },
            },
            { $sort: { _id: -1 } },
            { $limit: 30 },
        ]),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { byCategory, byCourse, byDuration, byDate }, "Financial breakdown reports retrieved"));
});
exports.exportCertificateReportExcel = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const applications = await certificate_application_model_js_1.CertificateApplication.find({ isDeleted: false })
        .populate("certificateId", "certificateNumber status issueDate")
        .sort({ createdAt: -1 })
        .lean();
    const rows = applications.map((a) => ({
        "Application Ref": a.applicationReference,
        "Applicant Name": a.fullName,
        Email: a.email,
        Mobile: a.mobile,
        Category: a.priceSnapshot?.categoryName || "",
        Course: a.courseName,
        Duration: a.durationLabel,
        "Fee (INR)": Math.round((a.priceSnapshot?.totalPaise || 0) / 100),
        "Payment Status": a.paymentStatus,
        "Application Status": a.status,
        "Certificate Number": a.certificateId?.certificateNumber || "",
        "Certificate Status": a.certificateId?.status || "",
        "Submitted At": a.createdAt ? new Date(a.createdAt).toISOString() : "",
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Certificates");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    await logAdminAction(req, "EXPORT_REPORT", "CertificateApplication", "ALL", `Exported ${rows.length} certificate application records to Excel.`);
    res.setHeader("Content-Disposition", `attachment; filename="Softverra-certificates-${Date.now()}.xlsx"`);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.send(buffer);
});
// ==================== CATEGORIES, SERVICES, TEMPLATES, TERMS ====================
exports.listAdminCategories = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const categories = await certificate_category_model_js_1.CertificateCategory.find({ isDeleted: false })
        .sort({ displayOrder: 1, createdAt: 1 })
        .lean();
    res.status(200).json(new api_response_js_1.ApiResponse(200, { categories }, "Categories fetched"));
});
exports.createAdminCategory = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.adminCategorySchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid category data.");
    }
    const d = parsed.data;
    const category = await certificate_category_model_js_1.CertificateCategory.create({
        ...d,
        slug: d.slug ? slugify(d.slug) : slugify(d.name),
        code: d.code.toUpperCase(),
    });
    await logAdminAction(req, "CREATE_CATEGORY", "CertificateCategory", category._id.toString(), `Created category ${category.name}`);
    res.status(201).json(new api_response_js_1.ApiResponse(201, { category }, "Category created"));
});
exports.updateAdminCategory = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = String(req.params.id || "");
    const category = await certificate_category_model_js_1.CertificateCategory.findByIdAndUpdate(id, { $set: req.body }, { new: true, runValidators: true });
    if (!category)
        throw new api_error_js_1.ApiError(404, "Category not found");
    await logAdminAction(req, "UPDATE_CATEGORY", "CertificateCategory", id, `Updated category ${category.name}`);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { category }, "Category updated"));
});
exports.listAdminServices = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const services = await certificate_service_model_js_1.CertificateService.find({ isDeleted: false })
        .populate("categoryId", "name code")
        .populate("templateId", "name layoutType")
        .sort({ createdAt: -1 })
        .lean();
    res.status(200).json(new api_response_js_1.ApiResponse(200, { services }, "Services fetched"));
});
exports.createAdminService = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.adminServiceSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid service data.");
    }
    const d = parsed.data;
    const durations = d.durations.map((dur) => ({
        ...dur,
        pricePaise: dur.pricePaise !== undefined ? dur.pricePaise : Math.round(dur.priceInr * 100),
    }));
    const service = await certificate_service_model_js_1.CertificateService.create({
        ...d,
        durations,
        slug: d.slug ? slugify(d.slug) : slugify(`${d.title}-${d.code}`),
        code: d.code.toUpperCase(),
    });
    await logAdminAction(req, "CREATE_SERVICE", "CertificateService", service._id.toString(), `Created service ${service.title}`);
    res.status(201).json(new api_response_js_1.ApiResponse(201, { service }, "Certificate service created"));
});
exports.updateAdminService = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = String(req.params.id || "");
    const payload = { ...req.body };
    if (Array.isArray(payload.durations)) {
        payload.durations = payload.durations
            .filter((dur) => dur && String(dur.label || "").trim())
            .map((dur) => ({
            label: String(dur.label).trim(),
            days: Math.max(1, Math.round(Number(dur.days || 1))),
            priceInr: Math.max(0, Number(dur.priceInr || 0)),
            pricePaise: Math.max(0, Math.round(Number(dur.priceInr || 0) * 100)),
            isActive: dur.isActive !== false,
        }));
    }
    const service = await certificate_service_model_js_1.CertificateService.findByIdAndUpdate(id, { $set: payload }, { new: true, runValidators: true });
    if (!service)
        throw new api_error_js_1.ApiError(404, "Service not found");
    await logAdminAction(req, "UPDATE_SERVICE", "CertificateService", id, `Updated service ${service.title}`);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { service }, "Certificate service updated"));
});
exports.listAdminTemplates = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const templates = await certificate_template_model_js_1.CertificateTemplate.find({ isDeleted: false }).sort({ isDefault: -1, createdAt: 1 }).lean();
    res.status(200).json(new api_response_js_1.ApiResponse(200, { templates }, "Templates fetched"));
});
exports.createAdminTemplate = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.adminTemplateSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid template data.");
    }
    const d = parsed.data;
    if (d.isDefault) {
        await certificate_template_model_js_1.CertificateTemplate.updateMany({}, { $set: { isDefault: false } });
    }
    const template = await certificate_template_model_js_1.CertificateTemplate.create({
        ...d,
        slug: d.slug ? slugify(d.slug) : slugify(d.name),
    });
    await logAdminAction(req, "CREATE_TEMPLATE", "CertificateTemplate", template._id.toString(), `Created template ${template.name}`);
    res.status(201).json(new api_response_js_1.ApiResponse(201, { template }, "Template created"));
});
exports.updateAdminTemplate = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = String(req.params.id || "");
    if (req.body?.isDefault) {
        await certificate_template_model_js_1.CertificateTemplate.updateMany({ _id: { $ne: id } }, { $set: { isDefault: false } });
    }
    const template = await certificate_template_model_js_1.CertificateTemplate.findByIdAndUpdate(id, { $set: req.body }, { new: true, runValidators: true });
    if (!template)
        throw new api_error_js_1.ApiError(404, "Template not found");
    await logAdminAction(req, "UPDATE_TEMPLATE", "CertificateTemplate", id, `Updated template ${template.name}`);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { template }, "Template updated"));
});
exports.listAdminTerms = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const terms = await certificate_terms_version_model_js_1.CertificateTermsVersion.find({}).sort({ effectiveFrom: -1 }).lean();
    res.status(200).json(new api_response_js_1.ApiResponse(200, { terms }, "Terms versions fetched"));
});
exports.createAdminTerms = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { version, title, content, isActive } = req.body;
    if (!version || !title || !content) {
        throw new api_error_js_1.ApiError(400, "Version, title, and content are required.");
    }
    if (isActive) {
        await certificate_terms_version_model_js_1.CertificateTermsVersion.updateMany({}, { $set: { isActive: false } });
    }
    const term = await certificate_terms_version_model_js_1.CertificateTermsVersion.create({
        version,
        title,
        content,
        isActive: isActive ?? true,
        createdBy: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined,
    });
    await logAdminAction(req, "CREATE_TERMS", "CertificateTermsVersion", term._id.toString(), `Published terms ${version}`);
    res.status(201).json(new api_response_js_1.ApiResponse(201, { term }, "Terms version created"));
});
// ==================== APPLICATIONS, CERTIFICATES & OPERATIONS ====================
exports.listAdminApplications = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { search, categoryId, duration, paymentStatus, status, page = "1", limit = "25" } = req.query;
    const query = { isDeleted: false };
    if (categoryId)
        query.categoryId = categoryId;
    if (duration)
        query.durationLabel = duration;
    if (paymentStatus)
        query.paymentStatus = paymentStatus;
    if (status)
        query.status = status;
    if (search && String(search).trim()) {
        const s = String(search).trim();
        const matchingCerts = await certificate_model_js_1.Certificate.find({
            certificateNumber: { $regex: s, $options: "i" },
        })
            .select("_id")
            .lean();
        const certIds = matchingCerts.map((c) => c._id);
        query.$or = [
            { fullName: { $regex: s, $options: "i" } },
            { email: { $regex: s, $options: "i" } },
            { mobile: { $regex: s, $options: "i" } },
            { applicationReference: { $regex: s, $options: "i" } },
            ...(certIds.length > 0 ? [{ certificateId: { $in: certIds } }] : []),
        ];
    }
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 25));
    const [applications, total] = await Promise.all([
        certificate_application_model_js_1.CertificateApplication.find(query)
            .populate("categoryId", "name code")
            .populate("serviceId", "title courseName")
            .populate("certificateId", "certificateNumber status issuedAt verificationUrl")
            .sort({ createdAt: -1 })
            .skip((pageNum - 1) * limitNum)
            .limit(limitNum)
            .lean(),
        certificate_application_model_js_1.CertificateApplication.countDocuments(query),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { applications, total, page: pageNum, limit: limitNum }, "Applications fetched"));
});
exports.getAdminApplicationDetail = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const id = String(req.params.id || "");
    const application = await certificate_application_model_js_1.CertificateApplication.findById(id)
        .populate("categoryId")
        .populate("serviceId")
        .populate("certificateId")
        .lean();
    if (!application || application.isDeleted) {
        throw new api_error_js_1.ApiError(404, "Application not found");
    }
    const [payments, auditLogs] = await Promise.all([
        certificate_payment_model_js_1.CertificatePayment.find({ applicationId: application._id }).sort({ createdAt: -1 }).lean(),
        certificate_audit_log_model_js_1.CertificateAuditLog.find({ entityId: application._id.toString() }).sort({ createdAt: -1 }).limit(30).lean(),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { application, payments, auditLogs }, "Application detail fetched"));
});
exports.downloadAdminSupportingDoc = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { id, fileId } = req.params;
    const application = await certificate_application_model_js_1.CertificateApplication.findById(id);
    if (!application)
        throw new api_error_js_1.ApiError(404, "Application not found");
    const doc = application.supportingDocuments.find((d) => d.fileId === fileId);
    if (!doc)
        throw new api_error_js_1.ApiError(404, "Supporting document not found");
    const absPath = (0, certificate_storage_helper_js_1.resolvePrivateCertificateFile)(doc.relativePath);
    res.setHeader("Content-Type", doc.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${doc.originalName}"`);
    fs_1.default.createReadStream(absPath).pipe(res);
});
exports.downloadAdminCertificatePdf = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const cert = await certificate_model_js_1.Certificate.findById(req.params.certificateId);
    if (!cert)
        throw new api_error_js_1.ApiError(404, "Certificate not found");
    const absPath = (0, certificate_storage_helper_js_1.resolvePrivateCertificateFile)(cert.pdfStoragePath);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${cert.pdfFileName}"`);
    fs_1.default.createReadStream(absPath).pipe(res);
});
exports.adminIssueOrRegenerateCertificate = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const applicationId = String(req.params.id || "");
    const forceRegenerate = Boolean(req.body?.forceRegenerate);
    const app = await certificate_application_model_js_1.CertificateApplication.findById(applicationId);
    if (!app)
        throw new api_error_js_1.ApiError(404, "Application not found");
    // Admin can mark eligibility verified during manual approval/issuance
    if (!app.eligibilityVerified) {
        app.eligibilityVerified = true;
        await app.save();
    }
    const certificate = await certificate_issuance_service_js_1.CertificateIssuanceService.issueForApplication({
        applicationId,
        actorId: req.user?.userId,
        actorRole: req.user?.role,
        actorEmail: req.user?.email,
        forceRegenerate,
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.headers["user-agent"] || "Admin",
    });
    res.status(200).json(new api_response_js_1.ApiResponse(200, { certificate }, "Certificate generated successfully"));
});
exports.adminRevokeCertificate = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.adminRevokeSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Mandatory revocation reason is required.");
    }
    const cert = await certificate_model_js_1.Certificate.findById(req.params.certificateId);
    if (!cert)
        throw new api_error_js_1.ApiError(404, "Certificate not found");
    if (cert.status === "revoked")
        throw new api_error_js_1.ApiError(409, "Certificate is already revoked.");
    cert.status = "revoked";
    cert.revokedAt = new Date();
    cert.revokedBy = req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined;
    cert.revocationReason = parsed.data.reason;
    await cert.save();
    await certificate_application_model_js_1.CertificateApplication.findByIdAndUpdate(cert.applicationId, { $set: { status: "revoked" } });
    await logAdminAction(req, "CERTIFICATE_REVOKED", "Certificate", cert._id.toString(), `Revoked certificate ${cert.certificateNumber}. Reason: ${parsed.data.reason}`);
    (0, email_service_js_1.sendCertificateRevokedEmail)({
        email: cert.recipientEmail,
        name: cert.recipientName,
        certificateNumber: cert.certificateNumber,
        reason: parsed.data.reason,
    }).catch(() => { });
    res.status(200).json(new api_response_js_1.ApiResponse(200, { certificate: cert }, "Certificate revoked"));
});
exports.listAdminPayments = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { status, page = "1", limit = "30" } = req.query;
    const query = {};
    if (status)
        query.status = status;
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 30));
    const [payments, total] = await Promise.all([
        certificate_payment_model_js_1.CertificatePayment.find(query)
            .populate("applicationId", "applicationReference fullName courseName durationLabel")
            .sort({ createdAt: -1 })
            .skip((pageNum - 1) * limitNum)
            .limit(limitNum)
            .lean(),
        certificate_payment_model_js_1.CertificatePayment.countDocuments(query),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { payments, total, page: pageNum, limit: limitNum }, "Payments fetched"));
});
exports.initiateAdminRefund = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.adminRefundSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Refund reason is required.");
    }
    const payment = await certificate_payment_model_js_1.CertificatePayment.findById(req.params.paymentId);
    if (!payment)
        throw new api_error_js_1.ApiError(404, "Payment record not found");
    if (!["captured", "partially_refunded"].includes(payment.status) || !payment.razorpayPaymentId) {
        throw new api_error_js_1.ApiError(400, "Only captured or partially refunded payments with a valid Razorpay Payment ID can be refunded.");
    }
    const alreadyRefunded = payment.refundAmountPaise || 0;
    const refundablePaise = payment.amountPaise - alreadyRefunded;
    if (refundablePaise <= 0) {
        throw new api_error_js_1.ApiError(409, "This payment has already been fully refunded.");
    }
    const amountToRefund = parsed.data.amountPaise || refundablePaise;
    if (amountToRefund > refundablePaise) {
        throw new api_error_js_1.ApiError(400, `Refund amount (${amountToRefund} paise) exceeds remaining refundable balance (${refundablePaise} paise).`);
    }
    const refund = await razorpay_service_js_1.RazorpayService.initiateRefund({
        paymentId: payment.razorpayPaymentId,
        amountPaise: amountToRefund,
        notes: {
            reason: parsed.data.reason,
            applicationReference: payment.applicationReference,
        },
    });
    const cumulativeRefunded = alreadyRefunded + amountToRefund;
    const isPartial = cumulativeRefunded < payment.amountPaise;
    payment.status = isPartial ? "partially_refunded" : "refunded";
    payment.refundId = refund?.id;
    payment.refundAmountPaise = cumulativeRefunded;
    payment.refundReason = parsed.data.reason;
    payment.refundedAt = new Date();
    await payment.save();
    await certificate_application_model_js_1.CertificateApplication.findByIdAndUpdate(payment.applicationId, {
        $set: {
            paymentStatus: payment.status,
            status: isPartial ? "paid" : "refunded",
        },
    });
    await logAdminAction(req, "PAYMENT_REFUNDED", "CertificatePayment", payment._id.toString(), `Refunded ₹${Math.round(amountToRefund / 100)} for ${payment.applicationReference}. Reason: ${parsed.data.reason}`);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { payment }, "Refund processed successfully"));
});
exports.reconcileAdminPayment = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const payment = await certificate_payment_model_js_1.CertificatePayment.findById(req.params.paymentId);
    if (!payment)
        throw new api_error_js_1.ApiError(404, "Payment record not found");
    if (["captured", "refunded", "partially_refunded"].includes(payment.status)) {
        return res.status(200).json(new api_response_js_1.ApiResponse(200, { payment, reconciled: false }, "Payment is already in a settled state."));
    }
    const client = razorpay_service_js_1.RazorpayService.getClient();
    const orderPayments = await client.orders.fetchPayments(payment.razorpayOrderId);
    const items = orderPayments?.items || [];
    const capturedItem = items.find((p) => String(p.status).toLowerCase() === "captured" &&
        Number(p.amount) === payment.amountPaise &&
        String(p.currency || "").toUpperCase() === payment.currency);
    if (!capturedItem) {
        await logAdminAction(req, "PAYMENT_RECONCILE_NO_CAPTURE", "CertificatePayment", payment._id.toString(), `Reconciliation checked order ${payment.razorpayOrderId}: no matching captured payment found on Razorpay.`);
        return res.status(200).json(new api_response_js_1.ApiResponse(200, { payment, reconciled: false }, "No captured payment found on Razorpay for this order."));
    }
    payment.razorpayPaymentId = String(capturedItem.id);
    payment.status = "captured";
    payment.verificationStatus = "api_verified";
    payment.method = capturedItem.method;
    payment.capturedAt = capturedItem.created_at ? new Date(Number(capturedItem.created_at) * 1000) : new Date();
    await payment.save();
    const application = await certificate_application_model_js_1.CertificateApplication.findById(payment.applicationId);
    let certificate = null;
    if (application) {
        application.paymentStatus = "captured";
        if (!["issued", "revoked"].includes(application.status)) {
            application.status = "paid";
        }
        await application.save();
        const service = await certificate_service_model_js_1.CertificateService.findById(application.serviceId);
        const category = await certificate_category_model_js_1.CertificateCategory.findById(application.categoryId);
        if (service?.instantIssuance && category?.allowsInstantIssuance && application.eligibilityVerified) {
            certificate = await certificate_issuance_service_js_1.CertificateIssuanceService.issueForApplication({
                applicationId: application._id.toString(),
                actorId: req.user?.userId,
                actorRole: req.user?.role,
                actorEmail: req.user?.email,
                ipAddress: req.ip || "127.0.0.1",
                userAgent: req.headers["user-agent"] || "Admin-Reconcile",
            }).catch(() => null);
        }
    }
    await logAdminAction(req, "PAYMENT_RECONCILED", "CertificatePayment", payment._id.toString(), `Reconciled captured payment ${payment.razorpayPaymentId} for ${payment.applicationReference}.`);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { payment, certificate, reconciled: true }, "Payment reconciled and updated from Razorpay."));
});
exports.listAdminCorrectionRequests = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const requests = await certificate_correction_request_model_js_1.CertificateCorrectionRequest.find({})
        .sort({ createdAt: -1 })
        .lean();
    res.status(200).json(new api_response_js_1.ApiResponse(200, { requests }, "Correction requests fetched"));
});
exports.reviewAdminCorrectionRequest = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { status, reviewNotes } = req.body;
    if (!["approved", "rejected"].includes(status)) {
        throw new api_error_js_1.ApiError(400, "Status must be 'approved' or 'rejected'.");
    }
    const cr = await certificate_correction_request_model_js_1.CertificateCorrectionRequest.findById(req.params.id);
    if (!cr)
        throw new api_error_js_1.ApiError(404, "Correction request not found");
    if (cr.status !== "pending")
        throw new api_error_js_1.ApiError(409, "Correction request already reviewed.");
    cr.status = status;
    cr.reviewNotes = reviewNotes || "";
    cr.reviewedBy = req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined;
    cr.reviewedByName = req.user?.name || "Admin";
    cr.reviewedAt = new Date();
    await cr.save();
    if (status === "approved") {
        const app = await certificate_application_model_js_1.CertificateApplication.findById(cr.applicationId);
        if (app) {
            if (cr.requestedFields.recipientName)
                app.fullName = cr.requestedFields.recipientName;
            if (cr.requestedFields.courseName)
                app.courseName = cr.requestedFields.courseName;
            if (cr.requestedFields.durationLabel)
                app.durationLabel = cr.requestedFields.durationLabel;
            if (cr.requestedFields.achievementDetails)
                app.achievementDetails = cr.requestedFields.achievementDetails;
            await app.save();
            await certificate_issuance_service_js_1.CertificateIssuanceService.issueForApplication({
                applicationId: app._id.toString(),
                actorId: req.user?.userId,
                actorRole: req.user?.role,
                actorEmail: req.user?.email,
                forceRegenerate: true,
                ipAddress: req.ip || "127.0.0.1",
                userAgent: req.headers["user-agent"] || "Admin",
            });
        }
    }
    await logAdminAction(req, `CORRECTION_${status.toUpperCase()}`, "CertificateCorrectionRequest", cr._id.toString(), `Correction request for ${cr.certificateNumber} ${status}.`);
    (0, email_service_js_1.sendCertificateCorrectionUpdateEmail)({
        email: cr.applicantEmail,
        name: cr.requestedFields.recipientName || "Applicant",
        certificateNumber: cr.certificateNumber,
        status,
        reviewNotes,
    }).catch(() => { });
    res.status(200).json(new api_response_js_1.ApiResponse(200, { request: cr }, `Correction request ${status}`));
});
exports.listAdminAuditLogs = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const [auditLogs, webhookEvents] = await Promise.all([
        certificate_audit_log_model_js_1.CertificateAuditLog.find({}).sort({ createdAt: -1 }).limit(100).lean(),
        certificate_webhook_event_model_js_1.CertificateWebhookEvent.find({}).sort({ processedAt: -1 }).limit(50).lean(),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { auditLogs, webhookEvents }, "Audit logs fetched"));
});
