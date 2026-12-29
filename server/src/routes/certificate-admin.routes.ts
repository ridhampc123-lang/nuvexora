import { Router } from "express";
import {
  adminIssueOrRegenerateCertificate,
  adminRevokeCertificate,
  createAdminCategory,
  createAdminService,
  createAdminTemplate,
  createAdminTerms,
  downloadAdminCertificatePdf,
  downloadAdminSupportingDoc,
  exportCertificateReportExcel,
  getAdminApplicationDetail,
  getCertificateDashboardStats,
  getCertificateFinancialReports,
  initiateAdminRefund,
  listAdminApplications,
  listAdminAuditLogs,
  listAdminCategories,
  listAdminCorrectionRequests,
  listAdminPayments,
  listAdminServices,
  listAdminTemplates,
  listAdminTerms,
  reconcileAdminPayment,
  reviewAdminCorrectionRequest,
  updateAdminCategory,
  updateAdminService,
  updateAdminTemplate,
} from "../controllers/certificate-admin.controller.js";
import { requirePermission } from "../middleware/auth.middleware.js";
import { CertificateIssuanceService } from "../services/certificate-issuance.service.js";
import { Certificate } from "../models/certificate.model.js";
import { CertificateApplication } from "../models/certificate-application.model.js";

const router = Router();

router.get("/dashboard", requirePermission("certificates.view"), getCertificateDashboardStats);
router.get("/reports/financial", requirePermission("certificates.payment.view", "certificates.view"), getCertificateFinancialReports);
router.get("/reports/export", requirePermission("certificates.export"), exportCertificateReportExcel);

// Configuration (Categories, Services, Templates, Terms)
router.get("/categories", requirePermission("certificates.view", "certificates.config"), listAdminCategories);
router.post("/categories", requirePermission("certificates.config"), createAdminCategory);
router.patch("/categories/:id", requirePermission("certificates.config"), updateAdminCategory);

router.get("/services", requirePermission("certificates.view", "certificates.config"), listAdminServices);
router.post("/services", requirePermission("certificates.config"), createAdminService);
router.patch("/services/:id", requirePermission("certificates.config"), updateAdminService);

router.get("/templates", requirePermission("certificates.view", "certificates.config"), listAdminTemplates);
router.post("/templates", requirePermission("certificates.config"), createAdminTemplate);
router.patch("/templates/:id", requirePermission("certificates.config"), updateAdminTemplate);

router.get("/terms", requirePermission("certificates.view", "certificates.config"), listAdminTerms);
router.post("/terms", requirePermission("certificates.config"), createAdminTerms);

// Applications & Issuance
router.get("/applications", requirePermission("certificates.view"), listAdminApplications);
router.get("/applications/:id", requirePermission("certificates.view"), getAdminApplicationDetail);
router.get("/applications/:id/documents/:fileId", requirePermission("certificates.view"), downloadAdminSupportingDoc);
router.post("/applications/:id/issue", requirePermission("certificates.regenerate", "certificates.edit"), adminIssueOrRegenerateCertificate);

// Issued Certificates & Revocation
router.get("/issued", requirePermission("certificates.view"), async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const query: Record<string, any> = {};

    if (search) {
      const matchingApps = await CertificateApplication.find({
        mobile: { $regex: search, $options: "i" },
      })
        .select("_id")
        .lean();
      const appIds = matchingApps.map((a) => a._id);

      query.$or = [
        { recipientName: { $regex: search, $options: "i" } },
        { recipientEmail: { $regex: search, $options: "i" } },
        { certificateNumber: { $regex: search, $options: "i" } },
        { courseName: { $regex: search, $options: "i" } },
        ...(appIds.length > 0 ? [{ applicationId: { $in: appIds } }] : []),
      ];
    }

    const certificates = await Certificate.find(query)
      .populate("applicationId", "mobile")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ success: true, data: certificates });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to list certificates" });
  }
});

router.post(
  "/direct-issue",
  requirePermission("certificates.regenerate", "certificates.edit", "certificates.config"),
  async (req: any, res) => {
    try {
      const {
        recipientName,
        recipientEmail,
        phone,
        courseName,
        durationLabel,
        relevantStartDate,
        relevantEndDate,
        issueDate,
        achievementDetails,
        signatoryName,
        signatoryTitle,
        categoryId,
        serviceId,
        templateId,
        internshipOfferId,
      } = req.body || {};

      if (!recipientName || !recipientEmail || !courseName || !durationLabel) {
        return res.status(400).json({
          success: false,
          message: "Recipient name, email, course name, and duration are required.",
        });
      }

      const certificate = await CertificateIssuanceService.issueDirectByAdmin({
        recipientName,
        recipientEmail,
        phone,
        courseName,
        durationLabel,
        relevantStartDate,
        relevantEndDate,
        issueDate,
        achievementDetails,
        signatoryName,
        signatoryTitle,
        categoryId,
        serviceId,
        templateId,
        internshipOfferId,
        actorId: req.user?.userId,
        actorRole: req.user?.role,
        actorEmail: req.user?.email,
        ipAddress: req.ip,
      });

      return res.status(201).json({
        success: true,
        message: `Certificate ${certificate.certificateNumber} issued successfully.`,
        data: certificate,
      });
    } catch (error: any) {
      return res.status(error?.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to issue certificate.",
      });
    }
  }
);

router.get("/issued/:certificateId/download", requirePermission("certificates.view"), downloadAdminCertificatePdf);
router.post("/issued/:certificateId/revoke", requirePermission("certificates.revoke"), adminRevokeCertificate);

// Payments & Refunds
router.get("/payments", requirePermission("certificates.payment.view"), listAdminPayments);
router.post("/payments/:paymentId/reconcile", requirePermission("certificates.payment.view"), reconcileAdminPayment);
router.post("/payments/:paymentId/refund", requirePermission("certificates.refund"), initiateAdminRefund);

// Correction Requests & Audit Logs
router.get("/correction-requests", requirePermission("certificates.view"), listAdminCorrectionRequests);
router.patch("/correction-requests/:id", requirePermission("certificates.edit", "certificates.regenerate"), reviewAdminCorrectionRequest);
router.get("/audit-logs", requirePermission("certificates.audit", "certificates.view"), listAdminAuditLogs);

export default router;
