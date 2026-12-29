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
