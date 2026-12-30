import { Response } from "express";
import fs from "fs";
import mongoose from "mongoose";
import * as XLSX from "xlsx";
import { AuthenticatedRequest } from "../types/index.js";
import { CertificateCategory } from "../models/certificate-category.model.js";
import { CertificateService } from "../models/certificate-service.model.js";
import { CertificateTemplate } from "../models/certificate-template.model.js";
import { CertificateTermsVersion } from "../models/certificate-terms-version.model.js";
import { CertificateApplication } from "../models/certificate-application.model.js";
import { CertificatePayment } from "../models/certificate-payment.model.js";
import { Certificate } from "../models/certificate.model.js";
import { CertificateAuditLog } from "../models/certificate-audit-log.model.js";
import { CertificateWebhookEvent } from "../models/certificate-webhook-event.model.js";
import { CertificateCorrectionRequest } from "../models/certificate-correction-request.model.js";
import { resolvePrivateCertificateFile } from "../helpers/certificate-storage.helper.js";
import {
  adminCategorySchema,
  adminRefundSchema,
  adminRevokeSchema,
  adminServiceSchema,
  adminTemplateSchema,
} from "../validations/certificate.validation.js";
import { CertificateIssuanceService } from "../services/certificate-issuance.service.js";
import { RazorpayService } from "../services/razorpay.service.js";
import {
  sendCertificateCorrectionUpdateEmail,
  sendCertificateRevokedEmail,
} from "../services/email.service.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";

function slugify(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function logAdminAction(
  req: AuthenticatedRequest,
  action: string,
  entityType: string,
  entityId: string,
  description: string,
  metadata?: Record<string, any>
) {
  await CertificateAuditLog.create({
    actorId: req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : undefined,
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

export const getCertificateDashboardStats = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const [
      totalApplications,
      pendingApplications,
      generationFailures,
      totalCertificatesIssued,
      certificatesRevoked,
      paymentAgg,
    ] = await Promise.all([
      CertificateApplication.countDocuments({ isDeleted: false }),
      CertificateApplication.countDocuments({
        isDeleted: false,
        status: { $in: ["submitted", "payment_pending", "paid", "generation_pending"] },
      }),
      CertificateApplication.countDocuments({ isDeleted: false, status: "generation_failed" }),
      Certificate.countDocuments({}),
      Certificate.countDocuments({ status: "revoked" }),
      CertificatePayment.aggregate([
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
      } else if (row._id === "refunded" || row._id === "partially_refunded") {
        successfulPayments += row.count;
        grossRevenuePaise += row.totalPaise;
        refundAmountPaise += row.refundedPaise || row.totalPaise;
      } else if (row._id === "failed" || row._id === "cancelled") {
        failedPayments += row.count;
      } else {
        pendingPayments += row.count;
      }
    }

    const netRevenuePaise = Math.max(0, grossRevenuePaise - refundAmountPaise);

    res.status(200).json(
      new ApiResponse(
        200,
        {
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
        },
        "Certificate dashboard statistics retrieved"
      )
    );
  }
);

export const getCertificateFinancialReports = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const [byCategory, byCourse, byDuration, byDate] = await Promise.all([
      CertificateApplication.aggregate([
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
      CertificateApplication.aggregate([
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
      CertificateApplication.aggregate([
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
      CertificatePayment.aggregate([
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

    res.status(200).json(
      new ApiResponse(
        200,
        { byCategory, byCourse, byDuration, byDate },
        "Financial breakdown reports retrieved"
      )
    );
  }
);

export const exportCertificateReportExcel = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const applications = await CertificateApplication.find({ isDeleted: false })
      .populate("certificateId", "certificateNumber status issueDate")
      .sort({ createdAt: -1 })
      .lean();

    const rows = applications.map((a: any) => ({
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

    await logAdminAction(
      req,
      "EXPORT_REPORT",
      "CertificateApplication",
      "ALL",
      `Exported ${rows.length} certificate application records to Excel.`
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Softverra-certificates-${Date.now()}.xlsx"`
    );
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.send(buffer);
  }
);

// ==================== CATEGORIES, SERVICES, TEMPLATES, TERMS ====================

export const listAdminCategories = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const categories = await CertificateCategory.find({ isDeleted: false })
    .sort({ displayOrder: 1, createdAt: 1 })
    .lean();
  res.status(200).json(new ApiResponse(200, { categories }, "Categories fetched"));
});

export const createAdminCategory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const parsed = adminCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid category data.");
  }
  const d = parsed.data;
  const category = await CertificateCategory.create({
    ...d,
    slug: d.slug ? slugify(d.slug) : slugify(d.name),
    code: d.code.toUpperCase(),
  });
  await logAdminAction(req, "CREATE_CATEGORY", "CertificateCategory", category._id.toString(), `Created category ${category.name}`);
  res.status(201).json(new ApiResponse(201, { category }, "Category created"));
});

export const updateAdminCategory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id || "");
  const category = await CertificateCategory.findByIdAndUpdate(
    id,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!category) throw new ApiError(404, "Category not found");
  await logAdminAction(req, "UPDATE_CATEGORY", "CertificateCategory", id, `Updated category ${category.name}`);
  res.status(200).json(new ApiResponse(200, { category }, "Category updated"));
});

export const listAdminServices = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const services = await CertificateService.find({ isDeleted: false })
    .populate("categoryId", "name code")
    .populate("templateId", "name layoutType")
    .sort({ createdAt: -1 })
    .lean();
  res.status(200).json(new ApiResponse(200, { services }, "Services fetched"));
});

export const createAdminService = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const parsed = adminServiceSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid service data.");
  }
  const d = parsed.data;
  const durations = d.durations.map((dur) => ({
    ...dur,
    pricePaise: dur.pricePaise !== undefined ? dur.pricePaise : Math.round(dur.priceInr * 100),
  }));
  const service = await CertificateService.create({
    ...d,
    durations,
    slug: d.slug ? slugify(d.slug) : slugify(`${d.title}-${d.code}`),
    code: d.code.toUpperCase(),
  });
  await logAdminAction(req, "CREATE_SERVICE", "CertificateService", service._id.toString(), `Created service ${service.title}`);
  res.status(201).json(new ApiResponse(201, { service }, "Certificate service created"));
});

export const updateAdminService = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id || "");
  const payload = { ...req.body };
  if (Array.isArray(payload.durations)) {
    payload.durations = payload.durations
      .filter((dur: any) => dur && String(dur.label || "").trim())
      .map((dur: any) => ({
        label: String(dur.label).trim(),
        days: Math.max(1, Math.round(Number(dur.days || 1))),
        priceInr: Math.max(0, Number(dur.priceInr || 0)),
        pricePaise: Math.max(0, Math.round(Number(dur.priceInr || 0) * 100)),
        isActive: dur.isActive !== false,
      }));
  }
  const service = await CertificateService.findByIdAndUpdate(
    id,
    { $set: payload },
    { new: true, runValidators: true }
  );
  if (!service) throw new ApiError(404, "Service not found");
  await logAdminAction(req, "UPDATE_SERVICE", "CertificateService", id, `Updated service ${service.title}`);
  res.status(200).json(new ApiResponse(200, { service }, "Certificate service updated"));
});

export const listAdminTemplates = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const templates = await CertificateTemplate.find({ isDeleted: false }).sort({ isDefault: -1, createdAt: 1 }).lean();
  res.status(200).json(new ApiResponse(200, { templates }, "Templates fetched"));
});

export const createAdminTemplate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const parsed = adminTemplateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid template data.");
  }
  const d = parsed.data;
  if (d.isDefault) {
    await CertificateTemplate.updateMany({}, { $set: { isDefault: false } });
  }
  const template = await CertificateTemplate.create({
    ...d,
    slug: d.slug ? slugify(d.slug) : slugify(d.name),
  });
  await logAdminAction(req, "CREATE_TEMPLATE", "CertificateTemplate", template._id.toString(), `Created template ${template.name}`);
  res.status(201).json(new ApiResponse(201, { template }, "Template created"));
});

export const updateAdminTemplate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id || "");
  if (req.body?.isDefault) {
    await CertificateTemplate.updateMany({ _id: { $ne: id } }, { $set: { isDefault: false } });
  }
  const template = await CertificateTemplate.findByIdAndUpdate(
    id,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!template) throw new ApiError(404, "Template not found");
  await logAdminAction(req, "UPDATE_TEMPLATE", "CertificateTemplate", id, `Updated template ${template.name}`);
  res.status(200).json(new ApiResponse(200, { template }, "Template updated"));
});

export const listAdminTerms = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const terms = await CertificateTermsVersion.find({}).sort({ effectiveFrom: -1 }).lean();
  res.status(200).json(new ApiResponse(200, { terms }, "Terms versions fetched"));
});

export const createAdminTerms = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { version, title, content, isActive } = req.body;
  if (!version || !title || !content) {
    throw new ApiError(400, "Version, title, and content are required.");
  }
  if (isActive) {
    await CertificateTermsVersion.updateMany({}, { $set: { isActive: false } });
  }
  const term = await CertificateTermsVersion.create({
    version,
    title,
    content,
    isActive: isActive ?? true,
    createdBy: req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : undefined,
  });
  await logAdminAction(req, "CREATE_TERMS", "CertificateTermsVersion", term._id.toString(), `Published terms ${version}`);
  res.status(201).json(new ApiResponse(201, { term }, "Terms version created"));
});

// ==================== APPLICATIONS, CERTIFICATES & OPERATIONS ====================

export const listAdminApplications = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { search, categoryId, duration, paymentStatus, status, page = "1", limit = "25" } = req.query;

  const query: Record<string, any> = { isDeleted: false };
  if (categoryId) query.categoryId = categoryId;
  if (duration) query.durationLabel = duration;
  if (paymentStatus) query.paymentStatus = paymentStatus;
  if (status) query.status = status;

  if (search && String(search).trim()) {
    const s = String(search).trim();
    const matchingCerts = await Certificate.find({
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
    CertificateApplication.find(query)
      .populate("categoryId", "name code")
      .populate("serviceId", "title courseName")
      .populate("certificateId", "certificateNumber status issuedAt verificationUrl")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    CertificateApplication.countDocuments(query),
  ]);

  res.status(200).json(
    new ApiResponse(200, { applications, total, page: pageNum, limit: limitNum }, "Applications fetched")
  );
});

export const getAdminApplicationDetail = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id || "");
  const application = await CertificateApplication.findById(id)
    .populate("categoryId")
    .populate("serviceId")
    .populate("certificateId")
    .lean();

  if (!application || application.isDeleted) {
    throw new ApiError(404, "Application not found");
  }

  const [payments, auditLogs] = await Promise.all([
    CertificatePayment.find({ applicationId: application._id }).sort({ createdAt: -1 }).lean(),
    CertificateAuditLog.find({ entityId: application._id.toString() }).sort({ createdAt: -1 }).limit(30).lean(),
  ]);

  res.status(200).json(new ApiResponse(200, { application, payments, auditLogs }, "Application detail fetched"));
});

export const downloadAdminSupportingDoc = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id, fileId } = req.params;
  const application = await CertificateApplication.findById(id);
  if (!application) throw new ApiError(404, "Application not found");

  const doc = application.supportingDocuments.find((d) => d.fileId === fileId);
  if (!doc) throw new ApiError(404, "Supporting document not found");

  const absPath = resolvePrivateCertificateFile(doc.relativePath);
  res.setHeader("Content-Type", doc.mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${doc.originalName}"`);
  fs.createReadStream(absPath).pipe(res);
});

export const downloadAdminCertificatePdf = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const cert = await Certificate.findById(req.params.certificateId);
  if (!cert) throw new ApiError(404, "Certificate not found");

  const absPath = resolvePrivateCertificateFile(cert.pdfStoragePath);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${cert.pdfFileName}"`);
  fs.createReadStream(absPath).pipe(res);
});

export const adminIssueOrRegenerateCertificate = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const applicationId = String(req.params.id || "");
    const forceRegenerate = Boolean(req.body?.forceRegenerate);

    const app = await CertificateApplication.findById(applicationId);
    if (!app) throw new ApiError(404, "Application not found");

    // Admin can mark eligibility verified during manual approval/issuance
    if (!app.eligibilityVerified) {
      app.eligibilityVerified = true;
      await app.save();
    }

    const certificate = await CertificateIssuanceService.issueForApplication({
      applicationId,
      actorId: req.user?.userId,
      actorRole: req.user?.role,
      actorEmail: req.user?.email,
      forceRegenerate,
      ipAddress: req.ip || "127.0.0.1",
      userAgent: req.headers["user-agent"] || "Admin",
    });

    res.status(200).json(new ApiResponse(200, { certificate }, "Certificate generated successfully"));
  }
);

export const adminRevokeCertificate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const parsed = adminRevokeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Mandatory revocation reason is required.");
  }

  const cert = await Certificate.findById(req.params.certificateId);
  if (!cert) throw new ApiError(404, "Certificate not found");
  if (cert.status === "revoked") throw new ApiError(409, "Certificate is already revoked.");

  cert.status = "revoked";
  cert.revokedAt = new Date();
  cert.revokedBy = req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : undefined;
  cert.revocationReason = parsed.data.reason;
  await cert.save();

  await CertificateApplication.findByIdAndUpdate(cert.applicationId, { $set: { status: "revoked" } });

  await logAdminAction(
    req,
    "CERTIFICATE_REVOKED",
    "Certificate",
    cert._id.toString(),
    `Revoked certificate ${cert.certificateNumber}. Reason: ${parsed.data.reason}`
  );

  sendCertificateRevokedEmail({
    email: cert.recipientEmail,
    name: cert.recipientName,
    certificateNumber: cert.certificateNumber,
    reason: parsed.data.reason,
  }).catch(() => {});

  res.status(200).json(new ApiResponse(200, { certificate: cert }, "Certificate revoked"));
});

export const listAdminPayments = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { status, page = "1", limit = "30" } = req.query;
  const query: Record<string, any> = {};
  if (status) query.status = status;

  const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 30));

  const [payments, total] = await Promise.all([
    CertificatePayment.find(query)
      .populate("applicationId", "applicationReference fullName courseName durationLabel")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    CertificatePayment.countDocuments(query),
  ]);

  res.status(200).json(new ApiResponse(200, { payments, total, page: pageNum, limit: limitNum }, "Payments fetched"));
});

export const initiateAdminRefund = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const parsed = adminRefundSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Refund reason is required.");
  }

  const payment = await CertificatePayment.findById(req.params.paymentId);
  if (!payment) throw new ApiError(404, "Payment record not found");
  if (!["captured", "partially_refunded"].includes(payment.status) || !payment.razorpayPaymentId) {
    throw new ApiError(400, "Only captured or partially refunded payments with a valid Razorpay Payment ID can be refunded.");
  }

  const alreadyRefunded = payment.refundAmountPaise || 0;
  const refundablePaise = payment.amountPaise - alreadyRefunded;
  if (refundablePaise <= 0) {
    throw new ApiError(409, "This payment has already been fully refunded.");
  }

  const amountToRefund = parsed.data.amountPaise || refundablePaise;
  if (amountToRefund > refundablePaise) {
    throw new ApiError(
      400,
      `Refund amount (${amountToRefund} paise) exceeds remaining refundable balance (${refundablePaise} paise).`
    );
  }

  const refund = await RazorpayService.initiateRefund({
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
  payment.refundId = (refund as any)?.id;
  payment.refundAmountPaise = cumulativeRefunded;
  payment.refundReason = parsed.data.reason;
  payment.refundedAt = new Date();
  await payment.save();

  await CertificateApplication.findByIdAndUpdate(payment.applicationId, {
    $set: {
      paymentStatus: payment.status,
      status: isPartial ? "paid" : "refunded",
    },
  });

  await logAdminAction(
    req,
    "PAYMENT_REFUNDED",
    "CertificatePayment",
    payment._id.toString(),
    `Refunded ₹${Math.round(amountToRefund / 100)} for ${payment.applicationReference}. Reason: ${parsed.data.reason}`
  );

  res.status(200).json(new ApiResponse(200, { payment }, "Refund processed successfully"));
});

export const reconcileAdminPayment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const payment = await CertificatePayment.findById(req.params.paymentId);
  if (!payment) throw new ApiError(404, "Payment record not found");

  if (["captured", "refunded", "partially_refunded"].includes(payment.status)) {
    return res.status(200).json(new ApiResponse(200, { payment, reconciled: false }, "Payment is already in a settled state."));
  }

  const client = RazorpayService.getClient();
  const orderPayments = await client.orders.fetchPayments(payment.razorpayOrderId);
  const items = (orderPayments as any)?.items || [];
  const capturedItem = items.find(
    (p: any) =>
      String(p.status).toLowerCase() === "captured" &&
      Number(p.amount) === payment.amountPaise &&
      String(p.currency || "").toUpperCase() === payment.currency
  );

  if (!capturedItem) {
    await logAdminAction(
      req,
      "PAYMENT_RECONCILE_NO_CAPTURE",
      "CertificatePayment",
      payment._id.toString(),
      `Reconciliation checked order ${payment.razorpayOrderId}: no matching captured payment found on Razorpay.`
    );
    return res.status(200).json(
      new ApiResponse(200, { payment, reconciled: false }, "No captured payment found on Razorpay for this order.")
    );
  }

  payment.razorpayPaymentId = String(capturedItem.id);
  payment.status = "captured";
  payment.verificationStatus = "api_verified";
  payment.method = capturedItem.method;
  payment.capturedAt = capturedItem.created_at ? new Date(Number(capturedItem.created_at) * 1000) : new Date();
  await payment.save();

  const application = await CertificateApplication.findById(payment.applicationId);
  let certificate = null;
  if (application) {
    application.paymentStatus = "captured";
    if (!["issued", "revoked"].includes(application.status)) {
      application.status = "paid";
    }
    await application.save();

    const service = await CertificateService.findById(application.serviceId);
    const category = await CertificateCategory.findById(application.categoryId);
    if (service?.instantIssuance && category?.allowsInstantIssuance && application.eligibilityVerified) {
      certificate = await CertificateIssuanceService.issueForApplication({
        applicationId: application._id.toString(),
        actorId: req.user?.userId,
        actorRole: req.user?.role,
        actorEmail: req.user?.email,
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.headers["user-agent"] || "Admin-Reconcile",
      }).catch(() => null);
    }
  }

  await logAdminAction(
    req,
    "PAYMENT_RECONCILED",
    "CertificatePayment",
    payment._id.toString(),
    `Reconciled captured payment ${payment.razorpayPaymentId} for ${payment.applicationReference}.`
  );

  res.status(200).json(
    new ApiResponse(200, { payment, certificate, reconciled: true }, "Payment reconciled and updated from Razorpay.")
  );
});

export const listAdminCorrectionRequests = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const requests = await CertificateCorrectionRequest.find({})
    .sort({ createdAt: -1 })
    .lean();
  res.status(200).json(new ApiResponse(200, { requests }, "Correction requests fetched"));
});

export const reviewAdminCorrectionRequest = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { status, reviewNotes } = req.body;
  if (!["approved", "rejected"].includes(status)) {
    throw new ApiError(400, "Status must be 'approved' or 'rejected'.");
  }

  const cr = await CertificateCorrectionRequest.findById(req.params.id);
  if (!cr) throw new ApiError(404, "Correction request not found");
  if (cr.status !== "pending") throw new ApiError(409, "Correction request already reviewed.");

  cr.status = status;
  cr.reviewNotes = reviewNotes || "";
  cr.reviewedBy = req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : undefined;
  cr.reviewedByName = req.user?.name || "Admin";
  cr.reviewedAt = new Date();
  await cr.save();

  if (status === "approved") {
    const app = await CertificateApplication.findById(cr.applicationId);
    if (app) {
      if (cr.requestedFields.recipientName) app.fullName = cr.requestedFields.recipientName;
      if (cr.requestedFields.courseName) app.courseName = cr.requestedFields.courseName;
      if (cr.requestedFields.durationLabel) app.durationLabel = cr.requestedFields.durationLabel;
      if (cr.requestedFields.achievementDetails) app.achievementDetails = cr.requestedFields.achievementDetails;
      await app.save();

      await CertificateIssuanceService.issueForApplication({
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

  await logAdminAction(
    req,
    `CORRECTION_${status.toUpperCase()}`,
    "CertificateCorrectionRequest",
    cr._id.toString(),
    `Correction request for ${cr.certificateNumber} ${status}.`
  );

  sendCertificateCorrectionUpdateEmail({
    email: cr.applicantEmail,
    name: cr.requestedFields.recipientName || "Applicant",
    certificateNumber: cr.certificateNumber,
    status,
    reviewNotes,
  }).catch(() => {});

  res.status(200).json(new ApiResponse(200, { request: cr }, `Correction request ${status}`));
});

export const listAdminAuditLogs = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const [auditLogs, webhookEvents] = await Promise.all([
    CertificateAuditLog.find({}).sort({ createdAt: -1 }).limit(100).lean(),
    CertificateWebhookEvent.find({}).sort({ processedAt: -1 }).limit(50).lean(),
  ]);
  res.status(200).json(new ApiResponse(200, { auditLogs, webhookEvents }, "Audit logs fetched"));
});
