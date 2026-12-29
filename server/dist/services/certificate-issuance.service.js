"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateIssuanceService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const certificate_application_model_js_1 = require("../models/certificate-application.model.js");
const certificate_category_model_js_1 = require("../models/certificate-category.model.js");
const certificate_service_model_js_1 = require("../models/certificate-service.model.js");
const certificate_template_model_js_1 = require("../models/certificate-template.model.js");
const certificate_model_js_1 = require("../models/certificate.model.js");
const certificate_audit_log_model_js_1 = require("../models/certificate-audit-log.model.js");
const certificate_number_service_js_1 = require("./certificate-number.service.js");
const certificate_pdf_service_js_1 = require("./certificate-pdf.service.js");
const certificate_storage_helper_js_1 = require("../helpers/certificate-storage.helper.js");
const email_service_js_1 = require("./email.service.js");
const api_error_js_1 = require("../utils/api-error.js");
function getPublicAppOrigin() {
    return (process.env.NEXT_PUBLIC_APP_URL ||
        process.env.CLIENT_URL ||
        "https://nuvexora.com").replace(/\/$/, "");
}
class CertificateIssuanceService {
    /**
     * Idempotently generates and issues a certificate for a verified paid application.
     * Guarantees at most 1 certificate per applicationId.
     */
    static async issueForApplication(params) {
        const app = await certificate_application_model_js_1.CertificateApplication.findById(params.applicationId);
        if (!app || app.isDeleted) {
            throw new api_error_js_1.ApiError(404, "Certificate application not found.");
        }
        if (app.paymentStatus !== "captured") {
            throw new api_error_js_1.ApiError(400, "Cannot issue certificate before payment is verified and captured.");
        }
        // Check existing certificate for idempotency
        const existingCert = await certificate_model_js_1.Certificate.findOne({ applicationId: app._id });
        if (existingCert && !params.forceRegenerate) {
            if (app.status !== "issued") {
                app.status = "issued";
                app.certificateId = existingCert._id;
                await app.save();
            }
            return existingCert;
        }
        const [service, category] = await Promise.all([
            certificate_service_model_js_1.CertificateService.findById(app.serviceId),
            certificate_category_model_js_1.CertificateCategory.findById(app.categoryId),
        ]);
        if (!service || service.isDeleted) {
            throw new api_error_js_1.ApiError(404, "Associated certificate service not found.");
        }
        if (!category || category.isDeleted) {
            throw new api_error_js_1.ApiError(404, "Associated certificate category not found.");
        }
        // Resolve template
        const templateId = app.templateId || service.templateId || category.defaultTemplateId;
        let template = templateId ? await certificate_template_model_js_1.CertificateTemplate.findById(templateId) : null;
        if (!template) {
            template = await certificate_template_model_js_1.CertificateTemplate.findOne({ isDefault: true, isActive: true });
        }
        try {
            app.status = "generation_pending";
            await app.save();
            const certificateNumber = existingCert
                ? existingCert.certificateNumber
                : await certificate_number_service_js_1.CertificateNumberService.allocateNextNumber(service.numberingPrefix || "NUV-CERT");
            const verificationUrl = `${getPublicAppOrigin()}/verify/${certificateNumber}`;
            const issueDate = existingCert ? existingCert.issueDate : new Date();
            let expiryDate = null;
            if (service.validityPolicy?.hasExpiry && service.validityPolicy.validityMonths) {
                expiryDate = new Date(issueDate);
                expiryDate.setMonth(expiryDate.getMonth() + service.validityPolicy.validityMonths);
            }
            const signatoryName = template?.signatoryName || "Authorized Signatory";
            const signatoryTitle = template?.signatoryTitle || "Director of Engineering & Training, Nuvexora Technologies";
            const organizationName = template?.organizationName || "Nuvexora Technologies";
            const resolvedCourseName = (app.courseName && app.courseName.trim()) ||
                (service.courseName && service.courseName.trim()) ||
                service.title;
            const { pdfBuffer, qrCodeDataUrl } = await certificate_pdf_service_js_1.CertificatePdfService.renderCertificatePdf({
                certificateNumber,
                recipientName: app.fullName,
                courseName: resolvedCourseName,
                categoryName: category.name,
                durationLabel: app.durationLabel,
                relevantStartDate: app.relevantStartDate || null,
                relevantEndDate: app.relevantEndDate || null,
                achievementDetails: app.achievementDetails || "",
                issueDate,
                expiryDate,
                signatoryName,
                signatoryTitle,
                organizationName,
                headerTitle: template?.headerTitle || "CERTIFICATE",
                subtitle: template?.subtitle || `OF ${category.name.toUpperCase()}`,
                footerText: template?.footerText ||
                    "Verify authenticity using the certificate ID or QR code.",
                primaryColor: template?.primaryColor || "#0F172A",
                accentColor: template?.accentColor || "#1D4ED8",
                layoutType: template?.layoutType || "classic_corporate",
                showDuration: template?.showDuration ?? true,
                showQrCode: template?.showQrCode ?? true,
                verificationUrl,
            });
            const versionSuffix = existingCert && params.forceRegenerate
                ? `v${(existingCert.generationAttempts || 1) + 1}`
                : undefined;
            const storedPdf = (0, certificate_storage_helper_js_1.saveIssuedCertificatePdf)(certificateNumber, pdfBuffer, versionSuffix);
            let certificate;
            if (existingCert && params.forceRegenerate) {
                // Preserve historical issued PDF reference rather than silently overwriting
                existingCert.previousPdfVersions = existingCert.previousPdfVersions || [];
                existingCert.previousPdfVersions.push({
                    pdfStoragePath: existingCert.pdfStoragePath,
                    pdfFileName: existingCert.pdfFileName,
                    pdfSha256: existingCert.pdfSha256,
                    archivedAt: new Date(),
                });
                existingCert.recipientName = app.fullName;
                existingCert.courseName = app.courseName;
                existingCert.durationLabel = app.durationLabel;
                existingCert.achievementDetails = app.achievementDetails || "";
                existingCert.qrCodeDataUrl = qrCodeDataUrl;
                existingCert.pdfStoragePath = storedPdf.relativePath;
                existingCert.pdfFileName = storedPdf.fileName;
                existingCert.pdfFileSizeBytes = storedPdf.sizeBytes;
                existingCert.pdfSha256 = storedPdf.sha256;
                existingCert.generationAttempts += 1;
                certificate = await existingCert.save();
            }
            else {
                try {
                    certificate = await certificate_model_js_1.Certificate.create({
                        certificateNumber,
                        applicationId: app._id,
                        userId: app.userId,
                        categoryId: category._id,
                        serviceId: service._id,
                        templateId: template?._id,
                        recipientName: app.fullName,
                        recipientEmail: app.email,
                        courseName: app.courseName,
                        categoryName: category.name,
                        durationLabel: app.durationLabel,
                        achievementDetails: app.achievementDetails || "",
                        issueDate,
                        expiryDate,
                        signatoryName,
                        signatoryTitle,
                        issuingOrganization: organizationName,
                        verificationUrl,
                        qrCodeDataUrl,
                        pdfStoragePath: storedPdf.relativePath,
                        pdfFileName: storedPdf.fileName,
                        pdfFileSizeBytes: storedPdf.sizeBytes,
                        pdfSha256: storedPdf.sha256,
                        status: "valid",
                        generationAttempts: 1,
                        issuedAt: new Date(),
                        isImmutable: true,
                    });
                }
                catch (createErr) {
                    // Concurrency guard: if a parallel request issued first, return the existing certificate
                    if (createErr?.code === 11000) {
                        const concurrentCert = await certificate_model_js_1.Certificate.findOne({ applicationId: app._id });
                        if (concurrentCert) {
                            app.status = "issued";
                            app.certificateId = concurrentCert._id;
                            await app.save();
                            return concurrentCert;
                        }
                    }
                    throw createErr;
                }
            }
            app.status = "issued";
            app.certificateId = certificate._id;
            app.lastGenerationError = undefined;
            await app.save();
            await certificate_audit_log_model_js_1.CertificateAuditLog.create({
                actorId: params.actorId ? new mongoose_1.default.Types.ObjectId(params.actorId) : undefined,
                actorRole: params.actorRole || "SYSTEM",
                actorEmail: params.actorEmail,
                action: params.forceRegenerate ? "CERTIFICATE_REGENERATED" : "CERTIFICATE_ISSUED",
                entityType: "Certificate",
                entityId: certificate._id.toString(),
                description: `Certificate ${certificateNumber} issued for ${app.fullName} (${app.applicationReference}).`,
                metadata: {
                    applicationReference: app.applicationReference,
                    certificateNumber,
                    pdfSha256: storedPdf.sha256,
                },
                ipAddress: params.ipAddress || "127.0.0.1",
                userAgent: params.userAgent || "System",
            });
            // Fire-and-forget confirmation email
            (0, email_service_js_1.sendCertificateIssuedEmail)({
                email: app.email,
                name: app.fullName,
                certificateNumber,
                courseName: app.courseName,
                categoryName: category.name,
                verificationUrl,
                applicationReference: app.applicationReference,
            }).catch(() => { });
            return certificate;
        }
        catch (error) {
            app.status = "generation_failed";
            app.lastGenerationError = error?.message || "Unknown certificate generation failure";
            await app.save();
            await certificate_audit_log_model_js_1.CertificateAuditLog.create({
                actorId: params.actorId ? new mongoose_1.default.Types.ObjectId(params.actorId) : undefined,
                actorRole: params.actorRole || "SYSTEM",
                actorEmail: params.actorEmail,
                action: "CERTIFICATE_GENERATION_FAILED",
                entityType: "CertificateApplication",
                entityId: app._id.toString(),
                description: `Certificate generation failed for ${app.applicationReference}: ${app.lastGenerationError}`,
                ipAddress: params.ipAddress || "127.0.0.1",
                userAgent: params.userAgent || "System",
            });
            throw error;
        }
    }
}
exports.CertificateIssuanceService = CertificateIssuanceService;
