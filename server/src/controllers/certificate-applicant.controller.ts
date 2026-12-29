import { Response } from "express";
import fs from "fs";
import mongoose from "mongoose";
import { AuthenticatedRequest } from "../types/index.js";
import { CertificateApplication } from "../models/certificate-application.model.js";
import { CertificatePayment } from "../models/certificate-payment.model.js";
import { Certificate } from "../models/certificate.model.js";
import { CertificateCorrectionRequest } from "../models/certificate-correction-request.model.js";
import { resolvePrivateCertificateFile } from "../helpers/certificate-storage.helper.js";
import { correctionRequestSchema } from "../validations/certificate.validation.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";

/**
 * GET /api/v1/certificates/my
 * Returns applications, payments, certificates, and correction requests for the authenticated user.
 */
export const getMyCertificatesDashboard = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user?.userId;
    const email = req.user?.email?.toLowerCase();

    if (!userId || !email) {
      throw new ApiError(401, "Authentication required.");
    }

    const ownerFilter = {
      $or: [{ userId: new mongoose.Types.ObjectId(userId) }, { email }],
      isDeleted: false,
    };

    const applications = await CertificateApplication.find(ownerFilter)
      .populate("categoryId", "name code")
      .populate("serviceId", "title courseName")
      .populate("certificateId", "certificateNumber status issueDate expiryDate verificationUrl")
      .sort({ createdAt: -1 })
      .lean();

    const appIds = applications.map((a) => a._id);

    const [payments, certificates, correctionRequests] = await Promise.all([
      CertificatePayment.find({ applicationId: { $in: appIds } }).sort({ createdAt: -1 }).lean(),
      Certificate.find({ applicationId: { $in: appIds } }).sort({ issuedAt: -1 }).lean(),
      CertificateCorrectionRequest.find({ applicationId: { $in: appIds } }).sort({ createdAt: -1 }).lean(),
    ]);

    res.status(200).json(
      new ApiResponse(
        200,
        { applications, payments, certificates, correctionRequests },
        "Applicant certificates retrieved"
      )
    );
  }
);

/**
 * GET /api/v1/certificates/my/:certificateId/download
 */
export const downloadMyCertificatePdf = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user?.userId;
    const email = req.user?.email?.toLowerCase();
    const cert = await Certificate.findById(req.params.certificateId);
    if (!cert) throw new ApiError(404, "Certificate not found");

    const isOwner =
      (cert.userId && cert.userId.toString() === userId) ||
      cert.recipientEmail.toLowerCase() === email;

    if (!isOwner && req.user?.role !== "SUPER_ADMIN" && req.user?.role !== "ADMIN") {
      throw new ApiError(403, "Unauthorized to download this certificate.");
    }

    const absPath = resolvePrivateCertificateFile(cert.pdfStoragePath);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${cert.pdfFileName}"`);
    fs.createReadStream(absPath).pipe(res);
  }
);

/**
 * POST /api/v1/certificates/my/correction-request
 */
export const submitMyCorrectionRequest = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = correctionRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid correction request.");
    }

    const userId = req.user?.userId;
    const email = req.user?.email?.toLowerCase();
    const cert = await Certificate.findById(parsed.data.certificateId);
    if (!cert) throw new ApiError(404, "Certificate not found");

    const isOwner =
      (cert.userId && cert.userId.toString() === userId) ||
      cert.recipientEmail.toLowerCase() === email;

    if (!isOwner) {
      throw new ApiError(403, "Unauthorized to request corrections for this certificate.");
    }

    const correction = await CertificateCorrectionRequest.create({
      certificateId: cert._id,
      applicationId: cert.applicationId,
      certificateNumber: cert.certificateNumber,
      applicantEmail: cert.recipientEmail,
      userId: userId ? new mongoose.Types.ObjectId(userId) : undefined,
      requestedFields: parsed.data.requestedFields,
      reason: parsed.data.reason,
      status: "pending",
    });

    res.status(201).json(new ApiResponse(201, { correction }, "Correction request submitted"));
  }
);
