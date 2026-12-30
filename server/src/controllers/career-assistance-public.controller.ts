import { Request, Response } from "express";
import crypto from "crypto";
import mongoose from "mongoose";
import {
  CAREER_ASSISTANCE_CURRENCY,
  CAREER_ASSISTANCE_FEE_INR,
  CAREER_ASSISTANCE_FEE_PAISE,
  CAREER_ASSISTANCE_PROGRAM_NAME,
} from "../constants/career-assistance.constants.js";
import { CareerAssistanceRegistration } from "../models/career-assistance-registration.model.js";
import { CareerAssistancePayment } from "../models/career-assistance-payment.model.js";
import { CareerAssistanceActivity } from "../models/career-assistance-activity.model.js";
import { CareerAssistanceGuidance } from "../models/career-assistance-guidance.model.js";
import { getActiveCareerAssistanceFormConfig } from "../models/career-assistance-form-config.model.js";
import { User } from "../models/user.model.js";
import { Notification as NotificationModel } from "../models/notification.model.js";
import { AuditLog } from "../models/audit-log.model.js";
import {
  deletePrivateCareerAssistanceResume,
  savePrivateCareerAssistanceResume,
} from "../helpers/career-assistance-storage.helper.js";
import {
  careerAssistanceDraftSchema,
  createOrderSchema,
  dataDeletionRequestSchema,
  recordPaymentFailureSchema,
  verifyPaymentSchema,
} from "../validations/career-assistance.validation.js";
import { RazorpayService } from "../services/razorpay.service.js";
import { sendCareerAssistanceConfirmationEmail } from "../services/email.service.js";
import { withOptionalTransaction } from "../services/permission.service.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { getIO } from "../socket/index.js";

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function generateRegistrationReference(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `NX-CAP-${y}${m}${d}-${rand}`;
}

async function notifyAdminsOfCareerAssistance(title: string, message: string, link: string, type: "info" | "success" | "warning" | "alert" = "success") {
  try {
    const admins = await User.find({
      role: { $in: ["SUPER_ADMIN", "ADMIN"] },
      status: "active",
    })
      .select("_id")
      .lean();

    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((admin) => ({
          recipientId: admin._id,
          title,
          message,
          type,
          link,
        }))
      );
    }
    try {
      getIO().to("admin_room").emit("dashboard_update", { type: "career_assistance_update" });
    } catch {}
  } catch (err) {
    console.warn("Career Assistance admin notification warning:", err);
  }
}

async function ensureGuidanceInitialized(
  registrationId: mongoose.Types.ObjectId,
  problemDescription: string,
  session: mongoose.ClientSession | null
) {
  const opts = session ? { session } : {};
  await CareerAssistanceGuidance.findOneAndUpdate(
    { registrationId },
    {
      $setOnInsert: {
        registrationId,
        candidateProblem: problemDescription,
        completionStatus: "not_started",
        progress: 0,
      },
    },
    { upsert: true, new: true, ...opts }
  );
}

async function sendConfirmationEmailOnce(registrationId: mongoose.Types.ObjectId) {
  const claimed = await CareerAssistanceRegistration.findOneAndUpdate(
    {
      _id: registrationId,
      paymentStatus: "PAYMENT_VERIFIED",
      confirmationEmailSentAt: { $exists: false },
    },
    { $set: { confirmationEmailSentAt: new Date() } },
    { new: true }
  );

  if (!claimed) return false;

  const sent = await sendCareerAssistanceConfirmationEmail({
    toEmail: claimed.email,
    candidateName: claimed.fullName,
    registrationReference: claimed.registrationReference,
    paymentReference: claimed.razorpayPaymentId || claimed.razorpayOrderId || claimed.registrationReference,
    amountInr: CAREER_ASSISTANCE_FEE_INR,
  });

  if (!sent) {
    // Roll back flag if SMTP is not configured / delivery failed so admin knows email wasn't sent
    await CareerAssistanceRegistration.updateOne(
      { _id: registrationId },
      { $unset: { confirmationEmailSentAt: 1 } }
    );
  }
  return sent;
}

function buildPublicRegistrationSummary(reg: any) {
  return {
    registrationId: reg._id.toString(),
    registrationReference: reg.registrationReference,
    fullName: reg.fullName,
    email: reg.email,
    phone: reg.phone,
    city: reg.city,
    state: reg.state,
    desiredRole: reg.desiredRole,
    careerStatus: reg.careerStatus,
    hasResume: Boolean(reg.resumeFileReference?.fileId),
    resumeName: reg.resumeFileReference?.originalName || null,
    submissionStatus: reg.submissionStatus,
    paymentStatus: reg.paymentStatus,
    currentWorkflowStatus: reg.currentWorkflowStatus,
    razorpayOrderId: reg.razorpayOrderId || null,
    razorpayPaymentId: reg.razorpayPaymentId || null,
    amountInr: CAREER_ASSISTANCE_FEE_INR,
    currency: CAREER_ASSISTANCE_CURRENCY,
    verifiedAt: reg.verifiedAt || null,
    createdAt: reg.createdAt,
  };
}

/**
 * GET /api/v1/public/career-assistance/config
 * Returns safe public payment & program configuration (never exposes secrets).
 */
export const getCareerAssistancePublicConfig = asyncHandler(async (_req: Request, res: Response) => {
  const rzConfig = RazorpayService.getPublicConfig();
  const formDoc = await getActiveCareerAssistanceFormConfig();
  const activeSteps = (formDoc.steps || [])
    .filter((s) => s.enabled !== false)
    .sort((a, b) => a.order - b.order)
    .map((s) => ({
      stepId: s.stepId,
      title: s.title,
      subtitle: s.subtitle || "",
      order: s.order,
      fields: (s.fields || [])
        .filter((f) => f.enabled !== false)
        .sort((a, b) => a.order - b.order),
    }));

  res.status(200).json(
    new ApiResponse(
      200,
      {
        programName: CAREER_ASSISTANCE_PROGRAM_NAME,
        feeInr: CAREER_ASSISTANCE_FEE_INR,
        feePaise: CAREER_ASSISTANCE_FEE_PAISE,
        currency: CAREER_ASSISTANCE_CURRENCY,
        razorpayConfigured: rzConfig.configured,
        razorpayMode: rzConfig.mode,
        razorpayKeyId: rzConfig.keyId,
        formSteps: activeSteps,
      },
      "Career Assistance public configuration retrieved."
    )
  );
});

/**
 * POST /api/v1/public/career-assistance/draft
 * Validates candidate details + optional/new resume upload and saves an unpaid draft.
 * Never marks unpaid drafts as submitted or paid.
 */
export const saveCareerAssistanceDraft = asyncHandler(async (req: Request, res: Response) => {
  let rawPayload: any = req.body;
  if (typeof req.body?.payload === "string") {
    try {
      rawPayload = JSON.parse(req.body.payload);
    } catch {
      throw new ApiError(400, "Invalid registration payload format.");
    }
  }

  // Anti-spam timing check (if client provides formStartedAt)
  if (typeof rawPayload?.formStartedAt === "number") {
    const elapsedMs = Date.now() - rawPayload.formStartedAt;
    if (elapsedMs >= 0 && elapsedMs < 800) {
      throw new ApiError(400, "Submission rejected by automated spam protection. Please retry.");
    }
  }

  const parsed = careerAssistanceDraftSchema.safeParse(rawPayload);
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message || "Validation failed.";
    throw new ApiError(400, firstMsg, parsed.error.issues);
  }

  const data = parsed.data;

  // Duplicate verified registration detection
  const existingVerified = await CareerAssistanceRegistration.findOne({
    paymentStatus: "PAYMENT_VERIFIED",
    isAnonymized: false,
    $or: [{ email: data.email }, { phone: data.phone }],
  })
    .select("registrationReference email phone verifiedAt")
    .lean();

  if (existingVerified) {
    throw new ApiError(
      409,
      `A verified Career Assistance registration (${existingVerified.registrationReference}) already exists for this email or mobile number. Contact contact@softverra.tech if you need assistance.`
    );
  }

  const ipAddress = req.ip || "127.0.0.1";
  const userAgent = (req.get("user-agent") || "Unknown").slice(0, 300);

  // Check if updating an existing unpaid draft with valid accessToken
  if (data.registrationId) {
    if (!mongoose.Types.ObjectId.isValid(data.registrationId)) {
      throw new ApiError(400, "Invalid draft registration ID.");
    }
    if (!data.accessToken) {
      throw new ApiError(401, "Registration access token is required to update this draft.");
    }

    const existingDraft = await CareerAssistanceRegistration.findById(data.registrationId).select(
      "+publicAccessTokenHash"
    );
    if (!existingDraft) {
      throw new ApiError(404, "Draft registration not found.");
    }

    if (!safeEqualHex(sha256Hex(data.accessToken), existingDraft.publicAccessTokenHash)) {
      throw new ApiError(403, "Invalid registration access token.");
    }

    if (existingDraft.paymentStatus === "PAYMENT_VERIFIED" || existingDraft.submissionStatus === "SUBMITTED") {
      throw new ApiError(409, "This registration has already been paid and submitted.");
    }

    let resumeRef = existingDraft.resumeFileReference || null;
    if (req.file) {
      const saved = savePrivateCareerAssistanceResume(existingDraft.registrationReference, req.file);
      if (resumeRef?.relativePath) {
        deletePrivateCareerAssistanceResume(resumeRef.relativePath);
      }
      resumeRef = saved;
    }

    existingDraft.fullName = data.fullName;
    existingDraft.email = data.email;
    existingDraft.phone = data.phone;
    existingDraft.whatsapp = data.whatsapp || "";
    existingDraft.city = data.city;
    existingDraft.state = data.state;
    existingDraft.education = {
      highestQualification: data.highestQualification,
      collegeUniversity: data.collegeUniversity || "",
      passingYear: data.passingYear || "",
      currentEducationStatus: data.currentEducationStatus || "",
      additionalCertifications: data.additionalCertifications || "",
    };
    existingDraft.qualification = data.highestQualification;
    existingDraft.passingYear = data.passingYear || "";
    existingDraft.careerStatus = data.careerStatus;
    existingDraft.desiredRole = data.desiredRole;
    existingDraft.preferredIndustry = data.preferredIndustry || "";
    existingDraft.experience = data.experience || "";
    existingDraft.currentEmploymentStatus = data.currentEmploymentStatus || "";
    existingDraft.technicalSkills = data.technicalSkills;
    existingDraft.programmingLanguages = data.programmingLanguages;
    existingDraft.frameworksTechnologies = data.frameworksTechnologies;
    existingDraft.nonTechnicalSkills = data.nonTechnicalSkills;
    existingDraft.relevantTools = data.relevantTools;
    existingDraft.careerChallenges = data.careerChallenges;
    existingDraft.careerProblemDescription = data.careerProblemDescription;
    existingDraft.expectedGuidance = data.expectedGuidance || "";
    existingDraft.dynamicAnswers = data.dynamicAnswers || {};
    existingDraft.lastCompletedStep = Math.max(
      existingDraft.lastCompletedStep || 1,
      data.lastCompletedStep || 1
    );
    if (data.lastStepTitle) {
      existingDraft.lastStepTitle = data.lastStepTitle;
    }
    existingDraft.isPartialDraft = Boolean(data.isPartialDraft);
    existingDraft.resumeFileReference = resumeRef;
    existingDraft.linkedinUrl = data.linkedinUrl || "";
    existingDraft.githubUrl = data.githubUrl || "";
    existingDraft.portfolioUrl = data.portfolioUrl || "";
    existingDraft.consentRecords = {
      ...data.consentRecords,
      consentedAt:
        data.consentRecords.privacyPolicyAccepted &&
        data.consentRecords.termsAccepted &&
        data.consentRecords.programTermsAccepted &&
        data.consentRecords.refundPolicyAccepted &&
        data.consentRecords.contactConsentAccepted
          ? new Date()
          : undefined,
      ipAddress,
      userAgent,
    };

    await existingDraft.save();

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          ...buildPublicRegistrationSummary(existingDraft),
          accessToken: data.accessToken,
        },
        "Draft registration updated."
      )
    );
  }

  // Create new unpaid draft
  const registrationReference = generateRegistrationReference();
  const accessToken = crypto.randomBytes(24).toString("hex");
  const publicAccessTokenHash = sha256Hex(accessToken);

  let resumeRef = null;
  if (req.file) {
    resumeRef = savePrivateCareerAssistanceResume(registrationReference, req.file);
  }

  const created = await CareerAssistanceRegistration.create({
    registrationReference,
    publicAccessTokenHash,
    fullName: data.fullName,
    email: data.email,
    phone: data.phone,
    whatsapp: data.whatsapp || "",
    city: data.city,
    state: data.state,
    education: {
      highestQualification: data.highestQualification,
      collegeUniversity: data.collegeUniversity || "",
      passingYear: data.passingYear || "",
      currentEducationStatus: data.currentEducationStatus || "",
      additionalCertifications: data.additionalCertifications || "",
    },
    qualification: data.highestQualification,
    passingYear: data.passingYear || "",
    careerStatus: data.careerStatus,
    desiredRole: data.desiredRole,
    preferredIndustry: data.preferredIndustry || "",
    experience: data.experience || "",
    currentEmploymentStatus: data.currentEmploymentStatus || "",
    technicalSkills: data.technicalSkills,
    programmingLanguages: data.programmingLanguages,
    frameworksTechnologies: data.frameworksTechnologies,
    nonTechnicalSkills: data.nonTechnicalSkills,
    relevantTools: data.relevantTools,
    careerChallenges: data.careerChallenges,
    careerProblemDescription: data.careerProblemDescription,
    expectedGuidance: data.expectedGuidance || "",
    dynamicAnswers: data.dynamicAnswers || {},
    lastCompletedStep: data.lastCompletedStep || 1,
    lastStepTitle: data.lastStepTitle || "Basic Details",
    isPartialDraft: Boolean(data.isPartialDraft),
    leadFollowUpStatus: "NEW_LEAD",
    resumeFileReference: resumeRef,
    linkedinUrl: data.linkedinUrl || "",
    githubUrl: data.githubUrl || "",
    portfolioUrl: data.portfolioUrl || "",
    consentRecords: {
      ...data.consentRecords,
      consentedAt:
        data.consentRecords.privacyPolicyAccepted &&
        data.consentRecords.termsAccepted &&
        data.consentRecords.programTermsAccepted &&
        data.consentRecords.refundPolicyAccepted &&
        data.consentRecords.contactConsentAccepted
          ? new Date()
          : undefined,
      ipAddress,
      userAgent,
    },
    submissionStatus: "DRAFT",
    paymentStatus: "NOT_STARTED",
    currentWorkflowStatus: "AWAITING_PAYMENT",
  });

  await CareerAssistanceActivity.create({
    registrationId: created._id,
    action: "DRAFT_CREATED",
    performedBy: {
      name: created.fullName,
      role: "CANDIDATE",
      source: "candidate",
    },
    notes: "Candidate saved initial Career Assistance registration draft (unpaid).",
    timestamp: new Date(),
  });

  res.status(201).json(
    new ApiResponse(
      201,
      {
        ...buildPublicRegistrationSummary(created),
        accessToken,
      },
      "Registration draft saved. Complete consent and ₹299 payment to submit."
    )
  );
});

/**
 * POST /api/v1/public/career-assistance/create-order
 * Creates an authoritative ₹299 (29900 paise) INR Razorpay Order.
 */
export const createCareerAssistanceOrder = asyncHandler(async (req: Request, res: Response) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid order request.");
  }

  const { registrationId, accessToken } = parsed.data;
  if (!mongoose.Types.ObjectId.isValid(registrationId)) {
    throw new ApiError(400, "Invalid registration ID.");
  }

  const registration = await CareerAssistanceRegistration.findById(registrationId).select(
    "+publicAccessTokenHash"
  );
  if (!registration) {
    throw new ApiError(404, "Registration record not found.");
  }

  if (!safeEqualHex(sha256Hex(accessToken), registration.publicAccessTokenHash)) {
    throw new ApiError(403, "Unauthorized registration access.");
  }

  if (registration.paymentStatus === "PAYMENT_VERIFIED" || registration.submissionStatus === "SUBMITTED") {
    throw new ApiError(
      409,
      `Payment has already been verified for registration ${registration.registrationReference}.`
    );
  }

  // Enforce explicit unchecked-by-default consent before creating payment order
  const c = registration.consentRecords;
  if (
    !c?.privacyPolicyAccepted ||
    !c?.termsAccepted ||
    !c?.programTermsAccepted ||
    !c?.refundPolicyAccepted ||
    !c?.contactConsentAccepted
  ) {
    throw new ApiError(
      400,
      "Please review and explicitly accept all required policies and contact consent before proceeding to payment."
    );
  }

  // Enforce resume upload presence
  if (!registration.resumeFileReference?.fileId) {
    throw new ApiError(400, "Please upload your Resume / CV (PDF, DOC, or DOCX) before proceeding to payment.");
  }

  // Re-check duplicate verified registration before opening checkout
  const duplicateVerified = await CareerAssistanceRegistration.findOne({
    _id: { $ne: registration._id },
    paymentStatus: "PAYMENT_VERIFIED",
    isAnonymized: false,
    $or: [{ email: registration.email }, { phone: registration.phone }],
  })
    .select("registrationReference")
    .lean();

  if (duplicateVerified) {
    throw new ApiError(
      409,
      `A verified registration (${duplicateVerified.registrationReference}) already exists for this email or phone.`
    );
  }

  const rzConfig = RazorpayService.getPublicConfig();
  if (!rzConfig.configured || !rzConfig.keyId) {
    throw new ApiError(
      503,
      "Online payment is temporarily unavailable because Razorpay credentials are not configured on the server."
    );
  }

  // Reuse an active unfailed ORDER_CREATED order if still valid to prevent orphan order spam
  if (
    registration.razorpayOrderId &&
    (registration.paymentStatus === "ORDER_CREATED" || registration.paymentStatus === "PAYMENT_PENDING")
  ) {
    const existingOrderPayment = await CareerAssistancePayment.findOne({
      registrationId: registration._id,
      razorpayOrderId: registration.razorpayOrderId,
      paymentStatus: { $in: ["ORDER_CREATED", "PAYMENT_PENDING"] },
    }).lean();

    if (existingOrderPayment) {
      return res.status(200).json(
        new ApiResponse(
          200,
          {
            orderId: registration.razorpayOrderId,
            amount: CAREER_ASSISTANCE_FEE_PAISE,
            amountInr: CAREER_ASSISTANCE_FEE_INR,
            currency: CAREER_ASSISTANCE_CURRENCY,
            keyId: rzConfig.keyId,
            registrationId: registration._id.toString(),
            registrationReference: registration.registrationReference,
            programName: CAREER_ASSISTANCE_PROGRAM_NAME,
            prefill: {
              name: registration.fullName,
              email: registration.email,
              contact: registration.phone,
            },
          },
          "Existing Razorpay order ready for checkout."
        )
      );
    }
  }

  const order = await RazorpayService.createCareerAssistanceOrder({
    registrationReference: registration.registrationReference,
    registrationId: registration._id.toString(),
    candidateEmail: registration.email,
    candidateName: registration.fullName,
  });

  await withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    await CareerAssistancePayment.create(
      [
        {
          registrationId: registration._id,
          registrationReference: registration.registrationReference,
          razorpayOrderId: order.id,
          amount: CAREER_ASSISTANCE_FEE_PAISE,
          amountInr: CAREER_ASSISTANCE_FEE_INR,
          currency: CAREER_ASSISTANCE_CURRENCY,
          paymentStatus: "ORDER_CREATED",
          signatureVerified: false,
        },
      ],
      opts
    );

    registration.submissionStatus = "PENDING_PAYMENT";
    registration.paymentStatus = "ORDER_CREATED";
    registration.razorpayOrderId = order.id;
    await registration.save(opts);

    await CareerAssistanceActivity.create(
      [
        {
          registrationId: registration._id,
          action: "RAZORPAY_ORDER_CREATED",
          performedBy: {
            name: registration.fullName,
            role: "CANDIDATE",
            source: "system",
          },
          notes: `Created Razorpay order ${order.id} for ₹${CAREER_ASSISTANCE_FEE_INR} (${CAREER_ASSISTANCE_CURRENCY}).`,
          metadata: { orderId: order.id, amount: CAREER_ASSISTANCE_FEE_PAISE },
          timestamp: new Date(),
        },
      ],
      opts
    );
  });

  res.status(200).json(
    new ApiResponse(
      200,
      {
        orderId: order.id,
        amount: CAREER_ASSISTANCE_FEE_PAISE,
        amountInr: CAREER_ASSISTANCE_FEE_INR,
        currency: CAREER_ASSISTANCE_CURRENCY,
        keyId: rzConfig.keyId,
        registrationId: registration._id.toString(),
        registrationReference: registration.registrationReference,
        programName: CAREER_ASSISTANCE_PROGRAM_NAME,
        prefill: {
          name: registration.fullName,
          email: registration.email,
          contact: registration.phone,
        },
      },
      "Razorpay order created successfully."
    )
  );
});

/**
 * POST /api/v1/public/career-assistance/verify-payment
 * Verifies Razorpay signature and fetches authoritative payment capture status.
 */
export const verifyCareerAssistancePayment = asyncHandler(async (req: Request, res: Response) => {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid payment verification payload.");
  }

  const {
    registrationId,
    accessToken,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = parsed.data;

  if (!mongoose.Types.ObjectId.isValid(registrationId)) {
    throw new ApiError(400, "Invalid registration ID.");
  }

  const registration = await CareerAssistanceRegistration.findById(registrationId).select(
    "+publicAccessTokenHash"
  );
  if (!registration) {
    throw new ApiError(404, "Registration record not found.");
  }

  if (!safeEqualHex(sha256Hex(accessToken), registration.publicAccessTokenHash)) {
    throw new ApiError(403, "Unauthorized registration access.");
  }

  // Ensure order belongs to this registration
  const orderPaymentRecord = await CareerAssistancePayment.findOne({
    registrationId: registration._id,
    razorpayOrderId: razorpay_order_id,
  });

  if (!orderPaymentRecord && registration.razorpayOrderId !== razorpay_order_id) {
    throw new ApiError(400, "Order ID does not belong to this registration.");
  }

  // Idempotent return if this exact payment is already verified
  if (
    registration.paymentStatus === "PAYMENT_VERIFIED" &&
    registration.razorpayPaymentId === razorpay_payment_id
  ) {
    return res.status(200).json(
      new ApiResponse(
        200,
        {
          verified: true,
          alreadyVerified: true,
          registration: buildPublicRegistrationSummary(registration),
        },
        "Payment already verified."
      )
    );
  }

  // 1. Official HMAC signature verification
  const isSignatureValid = RazorpayService.verifyCheckoutSignature({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
  });

  if (!isSignatureValid) {
    await AuditLog.create({
      action: "CAREER_ASSISTANCE_INVALID_PAYMENT_SIGNATURE",
      ipAddress: req.ip || "127.0.0.1",
      userAgent: req.get("user-agent") || "Unknown",
      details: {
        registrationId: registration._id.toString(),
        registrationReference: registration.registrationReference,
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
      },
    });
    throw new ApiError(400, "Payment signature verification failed. Payment not confirmed.");
  }

  // 2. Authoritative Razorpay API fetch to verify amount, currency, order association, and captured state
  const rzPayment = await RazorpayService.fetchAndValidatePayment({
    paymentId: razorpay_payment_id,
    expectedOrderId: razorpay_order_id,
  });

  if (!rzPayment.verified) {
    // Payment is authorized or pending capture — do NOT mark verified yet
    await withOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      await CareerAssistancePayment.findOneAndUpdate(
        { registrationId: registration._id, razorpayOrderId: razorpay_order_id },
        {
          $set: {
            razorpayPaymentId: razorpay_payment_id,
            paymentStatus: "PAYMENT_PENDING",
            signatureVerified: true,
            paymentMethod: rzPayment.method || "",
          },
        },
        opts
      );

      if (registration.paymentStatus !== "PAYMENT_VERIFIED") {
        registration.paymentStatus = "PAYMENT_PENDING";
        registration.submissionStatus = "PENDING_PAYMENT";
        registration.razorpayPaymentId = razorpay_payment_id;
        await registration.save(opts);
      }
    });

    return res.status(202).json(
      new ApiResponse(
        202,
        {
          verified: false,
          pending: true,
          registration: buildPublicRegistrationSummary(registration),
        },
        "Payment signature verified, awaiting capture confirmation from Razorpay."
      )
    );
  }

  // 3. Verified & Captured! Handle idempotently + detect duplicate payment if another paymentId already verified
  let duplicateDetected = false;

  await withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const freshReg = await CareerAssistanceRegistration.findById(registration._id, null, opts);
    if (!freshReg) throw new ApiError(404, "Registration not found.");

    const existingWithSamePaymentId = await CareerAssistancePayment.findOne(
      { razorpayPaymentId: razorpay_payment_id },
      null,
      opts
    );

    if (
      freshReg.paymentStatus === "PAYMENT_VERIFIED" &&
      freshReg.razorpayPaymentId &&
      freshReg.razorpayPaymentId !== razorpay_payment_id
    ) {
      duplicateDetected = true;
      freshReg.duplicatePaymentFlag = true;
      await freshReg.save(opts);

      if (!existingWithSamePaymentId) {
        await CareerAssistancePayment.findOneAndUpdate(
          { registrationId: freshReg._id, razorpayOrderId: razorpay_order_id },
          {
            $set: {
              razorpayPaymentId: razorpay_payment_id,
              amount: rzPayment.amount,
              amountInr: CAREER_ASSISTANCE_FEE_INR,
              currency: rzPayment.currency,
              paymentStatus: "PAYMENT_VERIFIED",
              signatureVerified: true,
              verificationMethod: "checkout_signature",
              transactionReference: razorpay_payment_id,
              paymentMethod: rzPayment.method || "",
              capturedAt: rzPayment.capturedAt || new Date(),
              isDuplicatePayment: true,
              reconciliationStatus: "duplicate_detected",
            },
          },
          { upsert: true, ...opts }
        );
      }

      await CareerAssistanceActivity.create(
        [
          {
            registrationId: freshReg._id,
            action: "DUPLICATE_PAYMENT_DETECTED",
            performedBy: { name: "Payment Verifier", role: "SYSTEM", source: "system" },
            notes: `Duplicate captured payment ${razorpay_payment_id} detected on order ${razorpay_order_id}. Flagged for reconciliation/refund.`,
            metadata: { razorpay_order_id, razorpay_payment_id },
            timestamp: new Date(),
          },
        ],
        opts
      );
      return;
    }

    // Normal first verified payment
    await CareerAssistancePayment.findOneAndUpdate(
      { registrationId: freshReg._id, razorpayOrderId: razorpay_order_id },
      {
        $set: {
          razorpayPaymentId: razorpay_payment_id,
          amount: rzPayment.amount,
          amountInr: CAREER_ASSISTANCE_FEE_INR,
          currency: rzPayment.currency,
          paymentStatus: "PAYMENT_VERIFIED",
          signatureVerified: true,
          verificationMethod: "checkout_signature",
          transactionReference: razorpay_payment_id,
          paymentMethod: rzPayment.method || "",
          capturedAt: rzPayment.capturedAt || new Date(),
        },
      },
      { upsert: true, new: true, ...opts }
    );

    freshReg.submissionStatus = "SUBMITTED";
    freshReg.paymentStatus = "PAYMENT_VERIFIED";
    freshReg.isPartialDraft = false;
    freshReg.leadFollowUpStatus = "CONVERTED_TO_PAID";
    freshReg.razorpayOrderId = razorpay_order_id;
    freshReg.razorpayPaymentId = razorpay_payment_id;
    freshReg.verifiedAt = freshReg.verifiedAt || new Date();
    if (freshReg.currentWorkflowStatus === "AWAITING_PAYMENT") {
      freshReg.currentWorkflowStatus = "PAYMENT_VERIFIED";
    }
    await freshReg.save(opts);

    await ensureGuidanceInitialized(freshReg._id, freshReg.careerProblemDescription, session);

    await CareerAssistanceActivity.create(
      [
        {
          registrationId: freshReg._id,
          action: "PAYMENT_VERIFIED",
          performedBy: {
            name: freshReg.fullName,
            role: "CANDIDATE",
            source: "system",
          },
          notes: `Payment ${razorpay_payment_id} (₹299 INR) verified via checkout signature & Razorpay API.`,
          metadata: { razorpay_order_id, razorpay_payment_id, method: rzPayment.method },
          timestamp: new Date(),
        },
      ],
      opts
    );
  });

  const updatedReg = await CareerAssistanceRegistration.findById(registration._id).lean();

  if (duplicateDetected) {
    await notifyAdminsOfCareerAssistance(
      "Duplicate Career Assistance Payment Detected",
      `Candidate ${registration.fullName} (${registration.registrationReference}) completed a duplicate payment (${razorpay_payment_id}). Please review reconciliation.`,
      `/admin/career-assistance/${registration._id}`,
      "warning"
    );
  } else {
    await sendConfirmationEmailOnce(registration._id);
    await notifyAdminsOfCareerAssistance(
      "New Career Assistance Registration",
      `${registration.fullName} completed ₹299 registration (${registration.registrationReference}).`,
      `/admin/career-assistance/${registration._id}`,
      "success"
    );
  }

  res.status(200).json(
    new ApiResponse(
      200,
      {
        verified: true,
        duplicateDetected,
        registration: buildPublicRegistrationSummary(updatedReg),
      },
      "Career Assistance payment verified and registration confirmed."
    )
  );
});

/**
 * POST /api/v1/public/career-assistance/payment-failed
 * Safely records failed or cancelled checkout attempts without losing candidate draft data.
 */
export const recordCareerAssistancePaymentFailure = asyncHandler(async (req: Request, res: Response) => {
  const parsed = recordPaymentFailureSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, "Invalid failure notification payload.");
  }

  const { registrationId, accessToken, razorpay_order_id, razorpay_payment_id, reason, status } = parsed.data;
  if (!mongoose.Types.ObjectId.isValid(registrationId)) {
    throw new ApiError(400, "Invalid registration ID.");
  }

  const registration = await CareerAssistanceRegistration.findById(registrationId).select(
    "+publicAccessTokenHash"
  );
  if (!registration) {
    throw new ApiError(404, "Registration not found.");
  }

  if (!safeEqualHex(sha256Hex(accessToken), registration.publicAccessTokenHash)) {
    throw new ApiError(403, "Unauthorized registration access.");
  }

  // Never downgrade an already verified payment
  if (registration.paymentStatus === "PAYMENT_VERIFIED") {
    return res.status(200).json(
      new ApiResponse(
        200,
        { registration: buildPublicRegistrationSummary(registration) },
        "Registration payment is already verified."
      )
    );
  }

  const targetStatus = status === "PAYMENT_PENDING" ? "PAYMENT_PENDING" : "PAYMENT_FAILED";
  const orderId = razorpay_order_id || registration.razorpayOrderId;

  if (orderId) {
    await CareerAssistancePayment.findOneAndUpdate(
      {
        registrationId: registration._id,
        razorpayOrderId: orderId,
        paymentStatus: { $ne: "PAYMENT_VERIFIED" },
      },
      {
        $set: {
          paymentStatus: targetStatus,
          ...(razorpay_payment_id ? { razorpayPaymentId: razorpay_payment_id } : {}),
          failedReason: reason || "Checkout cancelled or payment failed.",
        },
      }
    );
  }

  registration.paymentStatus = targetStatus;
  registration.submissionStatus = "PENDING_PAYMENT";
  await registration.save();

  await CareerAssistanceActivity.create({
    registrationId: registration._id,
    action: targetStatus === "PAYMENT_FAILED" ? "PAYMENT_FAILED_OR_CANCELLED" : "PAYMENT_PENDING",
    performedBy: {
      name: registration.fullName,
      role: "CANDIDATE",
      source: "candidate",
    },
    notes: reason || "Candidate closed checkout or payment failed; draft preserved for retry.",
    metadata: { orderId, razorpay_payment_id },
    timestamp: new Date(),
  });

  res.status(200).json(
    new ApiResponse(
      200,
      { registration: buildPublicRegistrationSummary(registration) },
      "Payment status updated. Your registration details are preserved for retry."
    )
  );
});

/**
 * GET /api/v1/public/career-assistance/status/:registrationReference?token=...
 * Candidate-safe status check for confirmation or pending verification state.
 */
export const getCareerAssistanceRegistrationStatus = asyncHandler(async (req: Request, res: Response) => {
  const registrationReference = String(req.params.registrationReference || "").trim();
  const token = String(req.query.token || "").trim();

  if (!registrationReference || !token) {
    throw new ApiError(400, "Registration reference and access token are required.");
  }

  const registration = await CareerAssistanceRegistration.findOne({ registrationReference }).select(
    "+publicAccessTokenHash"
  );

  if (!registration) {
    throw new ApiError(404, "Registration not found.");
  }

  if (!safeEqualHex(sha256Hex(token), registration.publicAccessTokenHash)) {
    throw new ApiError(403, "Invalid access token for this registration.");
  }

  res.status(200).json(
    new ApiResponse(
      200,
      {
        registration: buildPublicRegistrationSummary(registration),
      },
      "Registration status retrieved."
    )
  );
});

/**
 * POST /api/v1/public/career-assistance/webhook/razorpay
 * Dedicated Razorpay webhook handler using raw request body + RAZORPAY_WEBHOOK_SECRET.
 * Idempotent and immune to late payment.failed events overwriting verified captures.
 */
export const handleRazorpayWebhook = asyncHandler(async (req: Request, res: Response) => {
  const signature = String(req.headers["x-razorpay-signature"] || "");
  const eventId = String(req.headers["x-razorpay-event-id"] || "");
  const rawBody: Buffer | string | undefined = (req as any).rawBody;

  if (!rawBody || !signature) {
    throw new ApiError(400, "Missing Razorpay webhook signature or raw payload.");
  }

  const valid = RazorpayService.verifyWebhookSignature(rawBody, signature);
  if (!valid) {
    await AuditLog.create({
      action: "RAZORPAY_WEBHOOK_INVALID_SIGNATURE",
      ipAddress: req.ip || "127.0.0.1",
      userAgent: req.get("user-agent") || "Razorpay-Webhook",
      details: { eventId },
    });
    throw new ApiError(401, "Invalid Razorpay webhook signature.");
  }

  const payload = typeof rawBody === "string" ? JSON.parse(rawBody) : JSON.parse(rawBody.toString("utf8"));
  const eventName = String(payload?.event || "");
  const paymentEntity = payload?.payload?.payment?.entity;
  const orderEntity = payload?.payload?.order?.entity;
  const refundEntity = payload?.payload?.refund?.entity;

  const razorpayOrderId = String(paymentEntity?.order_id || orderEntity?.id || "");
  const razorpayPaymentId = String(paymentEntity?.id || refundEntity?.payment_id || "");
  const effectiveEventId =
    eventId || sha256Hex(`${eventName}:${razorpayOrderId}:${razorpayPaymentId}:${payload?.created_at || ""}`);

  // Idempotency check across payment records
  const alreadyProcessed = await CareerAssistancePayment.findOne({
    "webhookEvents.eventId": effectiveEventId,
  }).lean();

  if (alreadyProcessed) {
    return res.status(200).json({ status: "ignored_duplicate", eventId: effectiveEventId });
  }

  if (!razorpayOrderId && !razorpayPaymentId) {
    return res.status(200).json({ status: "ignored_irrelevant", event: eventName });
  }

  // Locate payment/registration record
  let paymentRecord = razorpayOrderId
    ? await CareerAssistancePayment.findOne({ razorpayOrderId })
    : await CareerAssistancePayment.findOne({ razorpayPaymentId });

  let registration = paymentRecord
    ? await CareerAssistanceRegistration.findById(paymentRecord.registrationId)
    : razorpayOrderId
    ? await CareerAssistanceRegistration.findOne({ razorpayOrderId })
    : null;

  if (!registration && paymentEntity?.notes?.registrationReference) {
    registration = await CareerAssistanceRegistration.findOne({
      registrationReference: String(paymentEntity.notes.registrationReference),
    });
  }

  if (!registration) {
    // Not a Career Assistance order (or deleted) — acknowledge 200 so Razorpay doesn't retry forever
    return res.status(200).json({ status: "registration_not_matched", event: eventName });
  }

  if (eventName === "payment.captured" || eventName === "order.paid") {
    const amount = Number(paymentEntity?.amount || orderEntity?.amount_paid || 0);
    const currency = String(paymentEntity?.currency || orderEntity?.currency || "").toUpperCase();

    if (amount !== CAREER_ASSISTANCE_FEE_PAISE || currency !== CAREER_ASSISTANCE_CURRENCY) {
      await AuditLog.create({
        action: "RAZORPAY_WEBHOOK_AMOUNT_MISMATCH",
        ipAddress: req.ip || "127.0.0.1",
        userAgent: "Razorpay-Webhook",
        details: {
          registrationReference: registration.registrationReference,
          razorpayOrderId,
          razorpayPaymentId,
          amount,
          currency,
        },
      });
      return res.status(200).json({ status: "amount_mismatch_logged" });
    }

    let isDuplicate = false;
    await withOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      const freshReg = await CareerAssistanceRegistration.findById(registration!._id, null, opts);
      if (!freshReg) return;

      if (
        freshReg.paymentStatus === "PAYMENT_VERIFIED" &&
        freshReg.razorpayPaymentId &&
        razorpayPaymentId &&
        freshReg.razorpayPaymentId !== razorpayPaymentId
      ) {
        isDuplicate = true;
        freshReg.duplicatePaymentFlag = true;
        await freshReg.save(opts);

        await CareerAssistancePayment.findOneAndUpdate(
          { registrationId: freshReg._id, razorpayOrderId },
          {
            $set: {
              razorpayPaymentId,
              amount,
              amountInr: CAREER_ASSISTANCE_FEE_INR,
              currency,
              paymentStatus: "PAYMENT_VERIFIED",
              signatureVerified: true,
              verificationMethod: "webhook",
              transactionReference: razorpayPaymentId,
              paymentMethod: paymentEntity?.method || "",
              capturedAt: new Date(),
              isDuplicatePayment: true,
              reconciliationStatus: "duplicate_detected",
            },
            $push: {
              webhookEvents: { eventId: effectiveEventId, event: eventName, receivedAt: new Date(), status: "duplicate_flagged" },
            },
          },
          { upsert: true, ...opts }
        );

        await CareerAssistanceActivity.create(
          [
            {
              registrationId: freshReg._id,
              action: "WEBHOOK_DUPLICATE_PAYMENT_DETECTED",
              performedBy: { name: "Razorpay Webhook", role: "WEBHOOK", source: "razorpay_webhook" },
              notes: `Webhook ${eventName} detected duplicate payment ${razorpayPaymentId}.`,
              timestamp: new Date(),
            },
          ],
          opts
        );
        return;
      }

      await CareerAssistancePayment.findOneAndUpdate(
        { registrationId: freshReg._id, razorpayOrderId },
        {
          $set: {
            ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
            amount,
            amountInr: CAREER_ASSISTANCE_FEE_INR,
            currency,
            paymentStatus: "PAYMENT_VERIFIED",
            signatureVerified: true,
            verificationMethod: "webhook",
            transactionReference: razorpayPaymentId || razorpayOrderId,
            paymentMethod: paymentEntity?.method || "",
            capturedAt: new Date(),
          },
          $push: {
            webhookEvents: { eventId: effectiveEventId, event: eventName, receivedAt: new Date(), status: "processed" },
          },
        },
        { upsert: true, ...opts }
      );

      freshReg.submissionStatus = "SUBMITTED";
      freshReg.paymentStatus = "PAYMENT_VERIFIED";
      freshReg.isPartialDraft = false;
      freshReg.leadFollowUpStatus = "CONVERTED_TO_PAID";
      freshReg.razorpayOrderId = razorpayOrderId;
      if (razorpayPaymentId) freshReg.razorpayPaymentId = razorpayPaymentId;
      freshReg.verifiedAt = freshReg.verifiedAt || new Date();
      if (freshReg.currentWorkflowStatus === "AWAITING_PAYMENT") {
        freshReg.currentWorkflowStatus = "PAYMENT_VERIFIED";
      }
      await freshReg.save(opts);

      await ensureGuidanceInitialized(freshReg._id, freshReg.careerProblemDescription, session);

      await CareerAssistanceActivity.create(
        [
          {
            registrationId: freshReg._id,
            action: `WEBHOOK_${eventName.toUpperCase().replace(".", "_")}`,
            performedBy: { name: "Razorpay Webhook", role: "WEBHOOK", source: "razorpay_webhook" },
            notes: `Webhook confirmed captured payment (${razorpayPaymentId || razorpayOrderId}) for ₹299 INR.`,
            timestamp: new Date(),
          },
        ],
        opts
      );
    });

    if (isDuplicate) {
      await notifyAdminsOfCareerAssistance(
        "Duplicate Payment via Webhook",
        `Duplicate Razorpay capture (${razorpayPaymentId}) on ${registration.registrationReference}.`,
        `/admin/career-assistance/${registration._id}`,
        "warning"
      );
    } else {
      await sendConfirmationEmailOnce(registration._id);
      await notifyAdminsOfCareerAssistance(
        "Career Assistance Payment Captured",
        `${registration.fullName} (${registration.registrationReference}) verified via webhook.`,
        `/admin/career-assistance/${registration._id}`,
        "success"
      );
    }

    return res.status(200).json({ status: "processed", event: eventName });
  }

  if (eventName === "payment.failed") {
    // CRITICAL: Never allow a late payment.failed event to overwrite an already verified or refunded payment
    const protectedStates = new Set(["PAYMENT_VERIFIED", "REFUND_PENDING", "REFUNDED"]);
    if (
      protectedStates.has(registration.paymentStatus) ||
      (paymentRecord && protectedStates.has(paymentRecord.paymentStatus))
    ) {
      if (paymentRecord) {
        await CareerAssistancePayment.updateOne(
          { _id: paymentRecord._id },
          {
            $push: {
              webhookEvents: {
                eventId: effectiveEventId,
                event: eventName,
                receivedAt: new Date(),
                status: "ignored_already_verified",
              },
            },
          }
        );
      }
      return res.status(200).json({ status: "ignored_already_verified" });
    }

    const reason =
      paymentEntity?.error_description ||
      paymentEntity?.error_reason ||
      "Payment failed at gateway.";

    await CareerAssistancePayment.findOneAndUpdate(
      { registrationId: registration._id, razorpayOrderId, paymentStatus: { $ne: "PAYMENT_VERIFIED" } },
      {
        $set: {
          ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
          paymentStatus: "PAYMENT_FAILED",
          failedReason: reason,
        },
        $push: {
          webhookEvents: { eventId: effectiveEventId, event: eventName, receivedAt: new Date(), status: "processed" },
        },
      }
    );

    registration.paymentStatus = "PAYMENT_FAILED";
    registration.submissionStatus = "PENDING_PAYMENT";
    await registration.save();

    await CareerAssistanceActivity.create({
      registrationId: registration._id,
      action: "WEBHOOK_PAYMENT_FAILED",
      performedBy: { name: "Razorpay Webhook", role: "WEBHOOK", source: "razorpay_webhook" },
      notes: `Payment failed (${reason}).`,
      timestamp: new Date(),
    });

    return res.status(200).json({ status: "processed_failure" });
  }

  if (eventName === "refund.processed" || eventName === "refund.created") {
    const refundId = String(refundEntity?.id || "");
    const targetStatus = eventName === "refund.processed" ? "REFUNDED" : "REFUND_PENDING";

    await CareerAssistancePayment.findOneAndUpdate(
      { razorpayPaymentId },
      {
        $set: {
          paymentStatus: targetStatus,
          refundId,
          refundAmount: Number(refundEntity?.amount || CAREER_ASSISTANCE_FEE_PAISE),
          refundStatus: String(refundEntity?.status || eventName),
          ...(eventName === "refund.processed" ? { refundedAt: new Date(), reconciliationStatus: "refunded" } : {}),
        },
        $push: {
          webhookEvents: { eventId: effectiveEventId, event: eventName, receivedAt: new Date(), status: "processed" },
        },
      }
    );

    // Only update registration paymentStatus if the primary payment was refunded (not a duplicate payment)
    if (registration.razorpayPaymentId === razorpayPaymentId) {
      registration.paymentStatus = targetStatus;
      registration.refundRequest.status = eventName === "refund.processed" ? "refunded" : "processing";
      await registration.save();
    }

    await CareerAssistanceActivity.create({
      registrationId: registration._id,
      action: `WEBHOOK_${eventName.toUpperCase().replace(".", "_")}`,
      performedBy: { name: "Razorpay Webhook", role: "WEBHOOK", source: "razorpay_webhook" },
      notes: `Refund ${refundId} status updated via webhook (${targetStatus}).`,
      timestamp: new Date(),
    });

    return res.status(200).json({ status: "processed_refund" });
  }

  return res.status(200).json({ status: "acknowledged", event: eventName });
});

/**
 * POST /api/v1/public/career-assistance/data-deletion-request
 * Privacy-safe public data deletion request handler.
 */
export const submitDataDeletionRequest = asyncHandler(async (req: Request, res: Response) => {
  const parsed = dataDeletionRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid deletion request.");
  }

  const { registrationReference, email, reason } = parsed.data;
  const reg = await CareerAssistanceRegistration.findOne({
    registrationReference: registrationReference.toUpperCase(),
    email,
  });

  if (reg) {
    reg.dataDeletionRequestedAt = new Date();
    reg.dataDeletionReason = reason;
    await reg.save();

    await CareerAssistanceActivity.create({
      registrationId: reg._id,
      action: "DATA_DELETION_REQUESTED",
      performedBy: { name: reg.fullName, role: "CANDIDATE", source: "candidate" },
      notes: `Candidate submitted data deletion request: ${reason}`,
      timestamp: new Date(),
    });

    await notifyAdminsOfCareerAssistance(
      "Career Assistance Data Deletion Request",
      `Candidate ${reg.registrationReference} requested personal data deletion.`,
      `/admin/career-assistance/${reg._id}`,
      "warning"
    );
  }

  res.status(200).json(
    new ApiResponse(
      200,
      { submitted: true },
      "Your data deletion request has been logged. If matching records exist, our privacy team will process it within 7 business days (subject to statutory payment/tax record retention rules)."
    )
  );
});
