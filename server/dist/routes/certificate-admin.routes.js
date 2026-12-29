"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const certificate_admin_controller_js_1 = require("../controllers/certificate-admin.controller.js");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const router = (0, express_1.Router)();
router.get("/dashboard", (0, auth_middleware_js_1.requirePermission)("certificates.view"), certificate_admin_controller_js_1.getCertificateDashboardStats);
router.get("/reports/financial", (0, auth_middleware_js_1.requirePermission)("certificates.payment.view", "certificates.view"), certificate_admin_controller_js_1.getCertificateFinancialReports);
router.get("/reports/export", (0, auth_middleware_js_1.requirePermission)("certificates.export"), certificate_admin_controller_js_1.exportCertificateReportExcel);
// Configuration (Categories, Services, Templates, Terms)
router.get("/categories", (0, auth_middleware_js_1.requirePermission)("certificates.view", "certificates.config"), certificate_admin_controller_js_1.listAdminCategories);
router.post("/categories", (0, auth_middleware_js_1.requirePermission)("certificates.config"), certificate_admin_controller_js_1.createAdminCategory);
router.patch("/categories/:id", (0, auth_middleware_js_1.requirePermission)("certificates.config"), certificate_admin_controller_js_1.updateAdminCategory);
router.get("/services", (0, auth_middleware_js_1.requirePermission)("certificates.view", "certificates.config"), certificate_admin_controller_js_1.listAdminServices);
router.post("/services", (0, auth_middleware_js_1.requirePermission)("certificates.config"), certificate_admin_controller_js_1.createAdminService);
router.patch("/services/:id", (0, auth_middleware_js_1.requirePermission)("certificates.config"), certificate_admin_controller_js_1.updateAdminService);
router.get("/templates", (0, auth_middleware_js_1.requirePermission)("certificates.view", "certificates.config"), certificate_admin_controller_js_1.listAdminTemplates);
router.post("/templates", (0, auth_middleware_js_1.requirePermission)("certificates.config"), certificate_admin_controller_js_1.createAdminTemplate);
router.patch("/templates/:id", (0, auth_middleware_js_1.requirePermission)("certificates.config"), certificate_admin_controller_js_1.updateAdminTemplate);
router.get("/terms", (0, auth_middleware_js_1.requirePermission)("certificates.view", "certificates.config"), certificate_admin_controller_js_1.listAdminTerms);
router.post("/terms", (0, auth_middleware_js_1.requirePermission)("certificates.config"), certificate_admin_controller_js_1.createAdminTerms);
// Applications & Issuance
router.get("/applications", (0, auth_middleware_js_1.requirePermission)("certificates.view"), certificate_admin_controller_js_1.listAdminApplications);
router.get("/applications/:id", (0, auth_middleware_js_1.requirePermission)("certificates.view"), certificate_admin_controller_js_1.getAdminApplicationDetail);
router.get("/applications/:id/documents/:fileId", (0, auth_middleware_js_1.requirePermission)("certificates.view"), certificate_admin_controller_js_1.downloadAdminSupportingDoc);
router.post("/applications/:id/issue", (0, auth_middleware_js_1.requirePermission)("certificates.regenerate", "certificates.edit"), certificate_admin_controller_js_1.adminIssueOrRegenerateCertificate);
// Issued Certificates & Revocation
router.get("/issued/:certificateId/download", (0, auth_middleware_js_1.requirePermission)("certificates.view"), certificate_admin_controller_js_1.downloadAdminCertificatePdf);
router.post("/issued/:certificateId/revoke", (0, auth_middleware_js_1.requirePermission)("certificates.revoke"), certificate_admin_controller_js_1.adminRevokeCertificate);
// Payments & Refunds
router.get("/payments", (0, auth_middleware_js_1.requirePermission)("certificates.payment.view"), certificate_admin_controller_js_1.listAdminPayments);
router.post("/payments/:paymentId/reconcile", (0, auth_middleware_js_1.requirePermission)("certificates.payment.view"), certificate_admin_controller_js_1.reconcileAdminPayment);
router.post("/payments/:paymentId/refund", (0, auth_middleware_js_1.requirePermission)("certificates.refund"), certificate_admin_controller_js_1.initiateAdminRefund);
// Correction Requests & Audit Logs
router.get("/correction-requests", (0, auth_middleware_js_1.requirePermission)("certificates.view"), certificate_admin_controller_js_1.listAdminCorrectionRequests);
router.patch("/correction-requests/:id", (0, auth_middleware_js_1.requirePermission)("certificates.edit", "certificates.regenerate"), certificate_admin_controller_js_1.reviewAdminCorrectionRequest);
router.get("/audit-logs", (0, auth_middleware_js_1.requirePermission)("certificates.audit", "certificates.view"), certificate_admin_controller_js_1.listAdminAuditLogs);
exports.default = router;
