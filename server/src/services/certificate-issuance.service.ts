import mongoose from "mongoose";
import { CertificateApplication } from "../models/certificate-application.model.js";
import { CertificateCategory } from "../models/certificate-category.model.js";
import { CertificateService } from "../models/certificate-service.model.js";
import { CertificateTemplate } from "../models/certificate-template.model.js";
import { Certificate } from "../models/certificate.model.js";
import { CertificateAuditLog } from "../models/certificate-audit-log.model.js";
import { CertificateNumberService } from "./certificate-number.service.js";
import { CertificatePdfService } from "./certificate-pdf.service.js";
import { saveIssuedCertificatePdf } from "../helpers/certificate-storage.helper.js";
import { sendCertificateIssuedEmail } from "./email.service.js";
import { ApiError } from "../utils/api-error.js";

function getPublicAppOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.CLIENT_URL ||
    "https://nuvexora.com"
  ).replace(/\/$/, "");
}

export class CertificateIssuanceService {
  /**
   * Idempotently generates and issues a certificate for a verified paid application.
   * Guarantees at most 1 certificate per applicationId.
   */
  static async issueForApplication(params: {
    applicationId: string;
    actorId?: string;
    actorRole?: string;
    actorEmail?: string;
    forceRegenerate?: boolean;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const app = await CertificateApplication.findById(params.applicationId);
    if (!app || app.isDeleted) {
      throw new ApiError(404, "Certificate application not found.");
    }

    if (app.paymentStatus !== "captured") {
      throw new ApiError(
        400,
        "Cannot issue certificate before payment is verified and captured."
      );
    }

    // Check existing certificate for idempotency
    const existingCert = await Certificate.findOne({ applicationId: app._id });
    if (existingCert && !params.forceRegenerate) {
      if (app.status !== "issued") {
        app.status = "issued";
        app.certificateId = existingCert._id as mongoose.Types.ObjectId;
        await app.save();
      }
      return existingCert;
    }

    const [service, category] = await Promise.all([
      CertificateService.findById(app.serviceId),
      CertificateCategory.findById(app.categoryId),
    ]);

    if (!service || service.isDeleted) {
      throw new ApiError(404, "Associated certificate service not found.");
    }
    if (!category || category.isDeleted) {
      throw new ApiError(404, "Associated certificate category not found.");
    }

    // Resolve template
    const templateId = app.templateId || service.templateId || category.defaultTemplateId;
    let template = templateId ? await CertificateTemplate.findById(templateId) : null;
    if (!template) {
      template = await CertificateTemplate.findOne({ isDefault: true, isActive: true });
    }

    try {
      app.status = "generation_pending";
      await app.save();

      const certificateNumber = existingCert
        ? existingCert.certificateNumber
        : await CertificateNumberService.allocateNextNumber(service.numberingPrefix || "NUV-CERT");

      const verificationUrl = `${getPublicAppOrigin()}/verify/${certificateNumber}`;
      const issueDate = existingCert ? existingCert.issueDate : new Date();

      let expiryDate: Date | null = null;
      if (service.validityPolicy?.hasExpiry && service.validityPolicy.validityMonths) {
        expiryDate = new Date(issueDate);
        expiryDate.setMonth(expiryDate.getMonth() + service.validityPolicy.validityMonths);
      }

      const signatoryName = template?.signatoryName || "Authorized Signatory";
      const signatoryTitle =
        template?.signatoryTitle || "Director of Engineering & Training, Nuvexora Technologies";
      const organizationName = template?.organizationName || "Nuvexora Technologies";

      const resolvedCourseName =
        (app.courseName && app.courseName.trim()) ||
        (service.courseName && service.courseName.trim()) ||
        service.title;

      const { pdfBuffer, qrCodeDataUrl } = await CertificatePdfService.renderCertificatePdf({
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
        footerText:
          template?.footerText ||
          "Verify authenticity using the certificate ID or QR code.",
        primaryColor: template?.primaryColor || "#0F172A",
        accentColor: template?.accentColor || "#1D4ED8",
        layoutType: template?.layoutType || "classic_corporate",
        showDuration: template?.showDuration ?? true,
        showQrCode: template?.showQrCode ?? true,
        verificationUrl,
      });

      const versionSuffix =
        existingCert && params.forceRegenerate
          ? `v${(existingCert.generationAttempts || 1) + 1}`
          : undefined;
      const storedPdf = saveIssuedCertificatePdf(certificateNumber, pdfBuffer, versionSuffix);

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
      } else {
        try {
          certificate = await Certificate.create({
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
        } catch (createErr: any) {
          // Concurrency guard: if a parallel request issued first, return the existing certificate
          if (createErr?.code === 11000) {
            const concurrentCert = await Certificate.findOne({ applicationId: app._id });
            if (concurrentCert) {
              app.status = "issued";
              app.certificateId = concurrentCert._id as mongoose.Types.ObjectId;
              await app.save();
              return concurrentCert;
            }
          }
          throw createErr;
        }
      }

      app.status = "issued";
      app.certificateId = certificate._id as mongoose.Types.ObjectId;
      app.lastGenerationError = undefined;
      await app.save();

      await CertificateAuditLog.create({
        actorId: params.actorId ? new mongoose.Types.ObjectId(params.actorId) : undefined,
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
      sendCertificateIssuedEmail({
        email: app.email,
        name: app.fullName,
        certificateNumber,
        courseName: app.courseName,
        categoryName: category.name,
        verificationUrl,
        applicationReference: app.applicationReference,
      }).catch(() => {});

      return certificate;
    } catch (error: any) {
      app.status = "generation_failed";
      app.lastGenerationError = error?.message || "Unknown certificate generation failure";
      await app.save();

      await CertificateAuditLog.create({
        actorId: params.actorId ? new mongoose.Types.ObjectId(params.actorId) : undefined,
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
