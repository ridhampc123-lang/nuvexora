"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitMyCorrectionRequest = exports.downloadMyCertificatePdf = exports.getMyCertificatesDashboard = void 0;
const fs_1 = __importDefault(require("fs"));
const mongoose_1 = __importDefault(require("mongoose"));
const certificate_application_model_js_1 = require("../models/certificate-application.model.js");
const certificate_payment_model_js_1 = require("../models/certificate-payment.model.js");
const certificate_model_js_1 = require("../models/certificate.model.js");
const certificate_correction_request_model_js_1 = require("../models/certificate-correction-request.model.js");
const certificate_storage_helper_js_1 = require("../helpers/certificate-storage.helper.js");
const certificate_validation_js_1 = require("../validations/certificate.validation.js");
const api_error_js_1 = require("../utils/api-error.js");
const api_response_js_1 = require("../utils/api-response.js");
const async_handler_js_1 = require("../utils/async-handler.js");
/**
 * GET /api/v1/certificates/my
 * Returns applications, payments, certificates, and correction requests for the authenticated user.
 */
exports.getMyCertificatesDashboard = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const userId = req.user?.userId;
    const email = req.user?.email?.toLowerCase();
    if (!userId || !email) {
        throw new api_error_js_1.ApiError(401, "Authentication required.");
    }
    const ownerFilter = {
        $or: [{ userId: new mongoose_1.default.Types.ObjectId(userId) }, { email }],
        isDeleted: false,
    };
    const applications = await certificate_application_model_js_1.CertificateApplication.find(ownerFilter)
        .populate("categoryId", "name code")
        .populate("serviceId", "title courseName")
        .populate("certificateId", "certificateNumber status issueDate expiryDate verificationUrl")
        .sort({ createdAt: -1 })
        .lean();
    const appIds = applications.map((a) => a._id);
    const [payments, certificates, correctionRequests] = await Promise.all([
        certificate_payment_model_js_1.CertificatePayment.find({ applicationId: { $in: appIds } }).sort({ createdAt: -1 }).lean(),
        certificate_model_js_1.Certificate.find({ applicationId: { $in: appIds } }).sort({ issuedAt: -1 }).lean(),
        certificate_correction_request_model_js_1.CertificateCorrectionRequest.find({ applicationId: { $in: appIds } }).sort({ createdAt: -1 }).lean(),
    ]);
    res.status(200).json(new api_response_js_1.ApiResponse(200, { applications, payments, certificates, correctionRequests }, "Applicant certificates retrieved"));
});
/**
 * GET /api/v1/certificates/my/:certificateId/download
 */
exports.downloadMyCertificatePdf = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const userId = req.user?.userId;
    const email = req.user?.email?.toLowerCase();
    const cert = await certificate_model_js_1.Certificate.findById(req.params.certificateId);
    if (!cert)
        throw new api_error_js_1.ApiError(404, "Certificate not found");
    const isOwner = (cert.userId && cert.userId.toString() === userId) ||
        cert.recipientEmail.toLowerCase() === email;
    if (!isOwner && req.user?.role !== "SUPER_ADMIN" && req.user?.role !== "ADMIN") {
        throw new api_error_js_1.ApiError(403, "Unauthorized to download this certificate.");
    }
    const absPath = (0, certificate_storage_helper_js_1.resolvePrivateCertificateFile)(cert.pdfStoragePath);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${cert.pdfFileName}"`);
    fs_1.default.createReadStream(absPath).pipe(res);
});
/**
 * POST /api/v1/certificates/my/correction-request
 */
exports.submitMyCorrectionRequest = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const parsed = certificate_validation_js_1.correctionRequestSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new api_error_js_1.ApiError(400, parsed.error.issues[0]?.message || "Invalid correction request.");
    }
    const userId = req.user?.userId;
    const email = req.user?.email?.toLowerCase();
    const cert = await certificate_model_js_1.Certificate.findById(parsed.data.certificateId);
    if (!cert)
        throw new api_error_js_1.ApiError(404, "Certificate not found");
    const isOwner = (cert.userId && cert.userId.toString() === userId) ||
        cert.recipientEmail.toLowerCase() === email;
    if (!isOwner) {
        throw new api_error_js_1.ApiError(403, "Unauthorized to request corrections for this certificate.");
    }
    const correction = await certificate_correction_request_model_js_1.CertificateCorrectionRequest.create({
        certificateId: cert._id,
        applicationId: cert.applicationId,
        certificateNumber: cert.certificateNumber,
        applicantEmail: cert.recipientEmail,
        userId: userId ? new mongoose_1.default.Types.ObjectId(userId) : undefined,
        requestedFields: parsed.data.requestedFields,
        reason: parsed.data.reason,
        status: "pending",
    });
    res.status(201).json(new api_response_js_1.ApiResponse(201, { correction }, "Correction request submitted"));
});
