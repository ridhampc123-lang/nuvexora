import { Request, Response } from "express";
import mongoose from "mongoose";
import crypto from "crypto";
import fs from "fs";
import { AuthenticatedRequest } from "../types/index.js";
import { Career, generateJobSlug, generatePermanentJobToken } from "../models/career.model.js";
import { ApplicationForm } from "../models/application-form.model.js";
import { JobApplication, IApplicationAttachment } from "../models/job-application.model.js";
import { ApplicationStatusHistory } from "../models/application-status-history.model.js";
import { ApplicationNote } from "../models/application-note.model.js";
import { AuditLog } from "../models/audit-log.model.js";
import {
  APPLICATION_STATUSES,
  IFormFieldConfig,
  RECRUITMENT_TEMPLATES,
  STANDARD_CANDIDATE_FIELDS,
} from "../constants/recruitment.constants.js";
import {
  deleteJobPrivateStorage,
  deletePrivateRecruitmentFile,
  resolvePrivateRecruitmentFilePath,
  savePrivateRecruitmentFile,
} from "../helpers/recruitment-storage.helper.js";
import { validateCandidateSubmission } from "../validations/recruitment.validation.js";
import { sendEmail } from "../services/email.service.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { getIO } from "../socket/index.js";

const paramStr = (v: string | string[] | undefined): string =>
  Array.isArray(v) ? v[0] || "" : v || "";

const logRecruitmentAudit = async (
  req: AuthenticatedRequest,
  action: string,
  details: Record<string, any>
) => {
  try {
    await AuditLog.create({
      userId: req.user?.userId,
      action,
      ipAddress: req.ip || "127.0.0.1",
      userAgent: req.get("user-agent") || "Unknown",
      details,
    });
  } catch (err) {
    console.warn("Recruitment audit log warning:", err);
  }
};

const emitDashboardRefresh = () => {
  try {
    getIO().to("admin_room").emit("dashboard_update");
  } catch {}
};

const normalizeFormFields = (fields: any[]): IFormFieldConfig[] => {
  const seenIds = new Set<string>();
  return fields.map((f, idx) => {
    let fieldId = String(f.fieldId || `field_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    while (seenIds.has(fieldId)) {
      fieldId = `${fieldId}_${crypto.randomBytes(2).toString("hex")}`;
    }
    seenIds.add(fieldId);

    return {
      fieldId,
      standardKey: f.standardKey || undefined,
      label: String(f.label || "Untitled Question").trim(),
      description: String(f.description || "").trim(),
      placeholder: String(f.placeholder || "").trim(),
      type: f.type,
      required: Boolean(f.required),
      enabled: f.enabled !== false,
      order: idx,
      section: f.section || "job_specific",
      options: Array.isArray(f.options)
        ? f.options.map((o: any) => String(o).trim()).filter(Boolean)
        : [],
      validation: f.validation || undefined,
    };
  });
};

const checkJobPublicAvailability = (job: any) => {
  if (!job) {
    return {
      available: false,
      code: 404,
      reason: "not_found",
      message: "This job application link is invalid or no longer exists.",
    };
  }
  if (job.status !== "active") {
    return {
      available: false,
      code: 403,
      reason: job.status === "paused" ? "paused" : "closed",
      message:
        job.status === "paused"
          ? "Applications for this position are currently paused."
          : "This job position is no longer accepting applications.",
    };
  }
  if (!job.linkActive) {
    return {
      available: false,
      code: 403,
      reason: "paused",
      message: "This application link has been temporarily deactivated by the hiring team.",
    };
  }
  const now = new Date();
  if (job.applicationDeadline && new Date(job.applicationDeadline) < now) {
    return {
      available: false,
      code: 410,
      reason: "expired",
      message: "The application deadline for this position has passed.",
    };
  }
  if (job.linkExpiresAt && new Date(job.linkExpiresAt) < now) {
    return {
      available: false,
      code: 410,
      reason: "expired",
      message: "This application link has expired.",
    };
  }
  if (!job.publishedFormVersion || job.publishedFormVersion < 1) {
    return {
      available: false,
      code: 403,
      reason: "unpublished",
      message: "The application form for this position is not published yet.",
    };
  }
  return { available: true as const };
};

const generateUniqueApplicationReference = async (): Promise<string> => {
  const year = new Date().getFullYear();
  for (let i = 0; i < 6; i++) {
    const code = crypto.randomInt(100000, 999999);
    const ref = `NVX-APP-${year}-${code}`;
    const exists = await JobApplication.exists({ applicationReference: ref });
    if (!exists) return ref;
  }
  return `NVX-APP-${year}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
};

// ============================================================================
// ADMIN ENDPOINTS
// ============================================================================

export const getAllJobPositions = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const [jobs, statusStatsAgg, forms] = await Promise.all([
    Career.find().sort({ createdAt: -1 }).lean(),
    JobApplication.aggregate([
      {
        $group: {
          _id: { jobId: "$jobId", status: "$status" },
          count: { $sum: 1 },
        },
      },
    ]),
    ApplicationForm.find().sort({ version: -1 }).lean(),
  ]);

  const statsMap = new Map<
    string,
    {
      total: number;
      pending: number;
      newCount: number;
      underReview: number;
      shortlisted: number;
      interviewScheduled: number;
      selected: number;
      rejected: number;
      hired: number;
    }
  >();

  for (const row of statusStatsAgg) {
    const jId = String(row._id.jobId);
    const status = String(row._id.status);
    const count = Number(row.count || 0);
    if (!statsMap.has(jId)) {
      statsMap.set(jId, {
        total: 0,
        pending: 0,
        newCount: 0,
        underReview: 0,
        shortlisted: 0,
        interviewScheduled: 0,
        selected: 0,
        rejected: 0,
        hired: 0,
      });
    }
    const entry = statsMap.get(jId)!;
    entry.total += count;
    if (status === "New") {
      entry.newCount += count;
      entry.pending += count;
    } else if (status === "Under Review") {
      entry.underReview += count;
      entry.pending += count;
    } else if (status === "Shortlisted") {
      entry.shortlisted += count;
    } else if (status === "Interview Scheduled") {
      entry.interviewScheduled += count;
    } else if (status === "Selected") {
      entry.selected += count;
    } else if (status === "Rejected") {
      entry.rejected += count;
    } else if (status === "Hired") {
      entry.hired += count;
    }
  }

  const latestPublishedFormMap = new Map<string, any>();
  const latestDraftFormMap = new Map<string, any>();
  for (const form of forms) {
    const jId = String(form.jobId);
    if (form.published && !latestPublishedFormMap.has(jId)) {
      latestPublishedFormMap.set(jId, form);
    }
    if (!latestDraftFormMap.has(jId)) {
      latestDraftFormMap.set(jId, form);
    }
  }

  const enriched = jobs.map((job: any) => {
    const jId = String(job._id);
    const stats = statsMap.get(jId) || {
      total: 0,
      pending: 0,
      newCount: 0,
      underReview: 0,
      shortlisted: 0,
      interviewScheduled: 0,
      selected: 0,
      rejected: 0,
      hired: 0,
    };
    const publishedForm = latestPublishedFormMap.get(jId);
    const latestForm = latestDraftFormMap.get(jId);
    const enabledFieldsCount = (publishedForm || latestForm)?.fields?.filter(
      (f: any) => f.enabled !== false
    ).length || 0;

    return {
      ...job,
      stats,
      hasPublishedForm: Boolean(publishedForm && job.publishedFormVersion > 0),
      enabledFieldsCount,
      totalConfiguredFields: (publishedForm || latestForm)?.fields?.length || 0,
    };
  });

  return res
    .status(200)
    .json(new ApiResponse(200, enriched, "Job positions retrieved successfully"));
});

export const createJobPosition = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const {
    title,
    department,
    description,
    responsibilities,
    requiredSkills,
    requirements,
    qualifications,
    experienceRequirement,
    employmentType,
    workArrangement,
    location,
    salaryRange,
    openingsCount,
    applicationDeadline,
    linkExpiresAt,
    status,
    linkActive,
    showDescriptionOnPublicForm,
    templateKey,
  } = req.body;

  const applicationToken = generatePermanentJobToken(title);
  const slug = generateJobSlug(title);

  const job = await Career.create({
    title,
    slug,
    department,
    description,
    responsibilities: responsibilities || [],
    requiredSkills: requiredSkills || [],
    requirements: requirements?.length ? requirements : requiredSkills || [],
    qualifications: qualifications || [],
    experienceRequirement: experienceRequirement || "1 - 3 Years",
    experienceLevel: experienceRequirement || "1 - 3 Years",
    employmentType: employmentType || "Full-Time",
    type: ["Full-Time", "Part-Time", "Contract", "Remote"].includes(employmentType)
      ? employmentType
      : "Full-Time",
    workArrangement: workArrangement || "Hybrid",
    location,
    salaryRange: salaryRange || "",
    openingsCount: openingsCount || 1,
    applicationDeadline: applicationDeadline || null,
    linkExpiresAt: linkExpiresAt || null,
    status: status || "draft",
    isOpen: status === "active",
    applicationToken,
    linkActive: linkActive !== undefined ? linkActive : true,
    showDescriptionOnPublicForm:
      showDescriptionOnPublicForm !== undefined ? showDescriptionOnPublicForm : true,
    publishedFormVersion: 0,
    createdBy: req.user?.userId,
    updatedBy: req.user?.userId,
  });

  const chosenTemplate =
    (templateKey && RECRUITMENT_TEMPLATES[templateKey]) || RECRUITMENT_TEMPLATES.standard;
  const initialFields = normalizeFormFields(chosenTemplate.fields || []);

  await ApplicationForm.create({
    jobId: job._id,
    version: 1,
    fields: initialFields,
    published: false,
    isDraft: true,
    createdBy: req.user?.userId,
    updatedBy: req.user?.userId,
  });

  await logRecruitmentAudit(req, "RECRUITMENT_JOB_CREATED", {
    jobId: job._id,
    title: job.title,
    department: job.department,
    applicationToken: job.applicationToken,
  });

  emitDashboardRefresh();

  return res
    .status(201)
    .json(new ApiResponse(201, job, "Job position created successfully"));
});

export const getJobPositionById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const jobId = paramStr(req.params.jobId);
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new ApiError(400, "Invalid job position ID");
  }

  const job = await Career.findById(jobId).lean();
  if (!job) {
    throw new ApiError(404, "Job position not found");
  }

  const [forms, totalApps] = await Promise.all([
    ApplicationForm.find({ jobId }).sort({ version: -1 }).lean(),
    JobApplication.countDocuments({ jobId }),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        job,
        totalApplications: totalApps,
        forms,
      },
      "Job position details retrieved"
    )
  );
});

export const updateJobPosition = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const jobId = paramStr(req.params.jobId);
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new ApiError(400, "Invalid job position ID");
  }

  const job = await Career.findById(jobId);
  if (!job) {
    throw new ApiError(404, "Job position not found");
  }

  // Explicit allowlist - NEVER modify applicationToken when updating title/metadata
  const updatableFields = [
    "title",
    "department",
    "description",
    "responsibilities",
    "requiredSkills",
    "requirements",
    "qualifications",
    "experienceRequirement",
    "employmentType",
    "workArrangement",
    "location",
    "salaryRange",
    "openingsCount",
    "applicationDeadline",
    "linkExpiresAt",
    "status",
    "linkActive",
    "showDescriptionOnPublicForm",
  ] as const;

  for (const key of updatableFields) {
    if (req.body[key] !== undefined) {
      (job as any)[key] = req.body[key];
    }
  }

  if (req.body.title) {
    job.slug = generateJobSlug(req.body.title);
  }
  if (req.body.experienceRequirement) {
    job.experienceLevel = req.body.experienceRequirement;
  }
  if (req.body.employmentType) {
    job.type = (["Full-Time", "Part-Time", "Contract", "Remote"].includes(req.body.employmentType)
      ? req.body.employmentType
      : "Full-Time") as any;
  }
  if (req.body.status !== undefined) {
    job.isOpen = req.body.status === "active";
  }
  job.updatedBy = req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : undefined;

  await job.save();

  await logRecruitmentAudit(req, "RECRUITMENT_JOB_UPDATED", {
    jobId: job._id,
    title: job.title,
    status: job.status,
  });

  emitDashboardRefresh();

  return res.status(200).json(new ApiResponse(200, job, "Job position updated successfully"));
});

export const updateJobLinkConfig = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const jobId = paramStr(req.params.jobId);
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new ApiError(400, "Invalid job position ID");
  }

  const job = await Career.findById(jobId);
  if (!job) {
    throw new ApiError(404, "Job position not found");
  }

  const {
    linkActive,
    status,
    applicationDeadline,
    linkExpiresAt,
    showDescriptionOnPublicForm,
    regenerateToken,
  } = req.body;

  if (typeof linkActive === "boolean") job.linkActive = linkActive;
  if (status !== undefined) {
    job.status = status;
    job.isOpen = status === "active";
  }
  if (applicationDeadline !== undefined) job.applicationDeadline = applicationDeadline;
  if (linkExpiresAt !== undefined) job.linkExpiresAt = linkExpiresAt;
  if (typeof showDescriptionOnPublicForm === "boolean") {
    job.showDescriptionOnPublicForm = showDescriptionOnPublicForm;
  }
  if (regenerateToken === true) {
    job.applicationToken = generatePermanentJobToken(job.title);
  }
  job.updatedBy = req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : undefined;

  await job.save();

  await logRecruitmentAudit(req, "RECRUITMENT_LINK_UPDATED", {
    jobId: job._id,
    linkActive: job.linkActive,
    status: job.status,
    tokenRegenerated: Boolean(regenerateToken),
  });

  emitDashboardRefresh();

  return res.status(200).json(new ApiResponse(200, job, "Application link configuration updated"));
});

export const deleteJobPosition = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const jobId = paramStr(req.params.jobId);
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new ApiError(400, "Invalid job position ID");
  }

  const job = await Career.findById(jobId);
  if (!job) {
    throw new ApiError(404, "Job position not found");
  }

  const appCount = await JobApplication.countDocuments({ jobId });
  if (appCount > 0 && req.query.confirm !== "true") {
    throw new ApiError(
      400,
      `Safeguard active: This position has ${appCount} candidate application(s). Pass ?confirm=true after verifying deletion.`
    );
  }

  await Promise.all([
    ApplicationNote.deleteMany({ jobId }),
    ApplicationStatusHistory.deleteMany({ jobId }),
    JobApplication.deleteMany({ jobId }),
    ApplicationForm.deleteMany({ jobId }),
    Career.findByIdAndDelete(jobId),
  ]);

  deleteJobPrivateStorage(jobId);

  await logRecruitmentAudit(req, "RECRUITMENT_JOB_DELETED", {
    jobId,
    title: job.title,
    deletedApplicationsCount: appCount,
  });

  emitDashboardRefresh();

  return res
    .status(200)
    .json(new ApiResponse(200, null, "Job position and associated records deleted successfully"));
});

// ============================================================================
// FORM BUILDER ENDPOINTS
// ============================================================================

export const getJobFormBuilderData = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const jobId = paramStr(req.params.jobId);
    if (!mongoose.Types.ObjectId.isValid(jobId)) {
      throw new ApiError(400, "Invalid job position ID");
    }

    const job = await Career.findById(jobId).lean();
    if (!job) {
      throw new ApiError(404, "Job position not found");
    }

    const forms = await ApplicationForm.find({ jobId }).sort({ version: -1 }).lean();
    let draftForm = forms.find((f) => !f.published);
    const latestPublishedForm = forms.find((f) => f.published) || null;

    if (!draftForm) {
      if (latestPublishedForm) {
        draftForm = {
          ...latestPublishedForm,
          isDraft: true,
        };
      } else {
        const created = await ApplicationForm.create({
          jobId,
          version: 1,
          fields: normalizeFormFields(RECRUITMENT_TEMPLATES.standard.fields),
          published: false,
          isDraft: true,
          createdBy: req.user?.userId,
          updatedBy: req.user?.userId,
        });
        draftForm = created.toObject() as any;
      }
    }

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          job,
          draftForm,
          publishedForm: latestPublishedForm,
          versions: forms.map((f) => ({
            version: f.version,
            published: f.published,
            publishedAt: f.publishedAt,
            fieldsCount: f.fields?.length || 0,
            enabledCount: f.fields?.filter((fld: any) => fld.enabled !== false).length || 0,
            updatedAt: f.updatedAt,
          })),
          standardFields: STANDARD_CANDIDATE_FIELDS,
          templates: Object.entries(RECRUITMENT_TEMPLATES).map(([key, tpl]) => ({
            key,
            name: tpl.name,
            description: tpl.description,
            fields: tpl.fields,
          })),
        },
        "Form builder configuration retrieved"
      )
    );
  }
);

export const saveJobFormDraft = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const jobId = paramStr(req.params.jobId);
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new ApiError(400, "Invalid job position ID");
  }

  const job = await Career.findById(jobId);
  if (!job) {
    throw new ApiError(404, "Job position not found");
  }

  const normalizedFields = normalizeFormFields(req.body.fields || []);

  const existingDraft = await ApplicationForm.findOne({ jobId, published: false }).sort({
    version: -1,
  });

  let savedDraft;
  if (existingDraft) {
    existingDraft.fields = normalizedFields;
    existingDraft.updatedBy = req.user?.userId
      ? new mongoose.Types.ObjectId(req.user.userId)
      : undefined;
    savedDraft = await existingDraft.save();
  } else {
    const latestForm = await ApplicationForm.findOne({ jobId }).sort({ version: -1 }).lean();
    const nextVersion = latestForm ? latestForm.version + 1 : 1;
    savedDraft = await ApplicationForm.create({
      jobId,
      version: nextVersion,
      fields: normalizedFields,
      published: false,
      isDraft: true,
      createdBy: req.user?.userId,
      updatedBy: req.user?.userId,
    });
  }

  await logRecruitmentAudit(req, "RECRUITMENT_FORM_DRAFT_SAVED", {
    jobId,
    version: savedDraft.version,
    fieldsCount: normalizedFields.length,
  });

  return res
    .status(200)
    .json(new ApiResponse(200, savedDraft, "Application form draft saved successfully"));
});

export const publishJobForm = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const jobId = paramStr(req.params.jobId);
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new ApiError(400, "Invalid job position ID");
  }

  const job = await Career.findById(jobId);
  if (!job) {
    throw new ApiError(404, "Job position not found");
  }

  const normalizedFields = normalizeFormFields(req.body.fields || []);
  const enabledFields = normalizedFields.filter((f) => f.enabled !== false);
  if (enabledFields.length === 0) {
    throw new ApiError(
      400,
      "At least one enabled question is required before publishing the application form."
    );
  }

  // Always preserve previously published versions intact if applications exist or a published form exists.
  const existingDraft = await ApplicationForm.findOne({ jobId, published: false }).sort({
    version: -1,
  });
  const latestForm = await ApplicationForm.findOne({ jobId }).sort({ version: -1 }).lean();

  let publishedForm;
  if (existingDraft) {
    existingDraft.fields = normalizedFields;
    existingDraft.published = true;
    existingDraft.isDraft = false;
    existingDraft.publishedAt = new Date();
    existingDraft.updatedBy = req.user?.userId
      ? new mongoose.Types.ObjectId(req.user.userId)
      : undefined;
    publishedForm = await existingDraft.save();
  } else {
    const nextVersion = latestForm ? latestForm.version + 1 : 1;
    publishedForm = await ApplicationForm.create({
      jobId,
      version: nextVersion,
      fields: normalizedFields,
      published: true,
      isDraft: false,
      publishedAt: new Date(),
      createdBy: req.user?.userId,
      updatedBy: req.user?.userId,
    });
  }

  job.publishedFormVersion = publishedForm.version;
  if (req.body.activateJob !== false && job.status === "draft") {
    job.status = "active";
    job.isOpen = true;
    job.linkActive = true;
  }
  job.updatedBy = req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : undefined;
  await job.save();

  await logRecruitmentAudit(req, "RECRUITMENT_FORM_PUBLISHED", {
    jobId,
    title: job.title,
    version: publishedForm.version,
    enabledFieldsCount: enabledFields.length,
  });

  emitDashboardRefresh();

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        job,
        publishedForm,
      },
      `Application form v${publishedForm.version} published successfully`
    )
  );
});

// ============================================================================
// ADMIN POSITION-WISE CANDIDATE MANAGEMENT
// ============================================================================

export const getJobApplications = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const jobId = paramStr(req.params.jobId);
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new ApiError(400, "Invalid job position ID");
  }

  const job = await Career.findById(jobId).lean();
  if (!job) {
    throw new ApiError(404, "Job position not found");
  }

  const {
    search = "",
    status = "all",
    dateFrom,
    dateTo,
    sortBy = "submittedAt",
    sortOrder = "desc",
    page = "1",
    limit = "50",
  } = req.query as Record<string, string>;

  const objectJobId = new mongoose.Types.ObjectId(jobId);
  const query: Record<string, any> = { jobId: objectJobId };

  if (status && status !== "all" && APPLICATION_STATUSES.includes(status as any)) {
    query.status = status;
  }

  if (dateFrom || dateTo) {
    query.submittedAt = {};
    if (dateFrom) {
      const start = new Date(dateFrom);
      if (!Number.isNaN(start.getTime())) query.submittedAt.$gte = start;
    }
    if (dateTo) {
      const end = new Date(dateTo);
      if (!Number.isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999);
        query.submittedAt.$lte = end;
      }
    }
    if (Object.keys(query.submittedAt).length === 0) {
      delete query.submittedAt;
    }
  }

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    query.$or = [
      { applicationReference: regex },
      { "candidateInformation.fullName": regex },
      { "candidateInformation.email": regex },
      { "candidateInformation.phone": regex },
      { "candidateInformation.location": regex },
      { "candidateInformation.qualification": regex },
      { "candidateInformation.experience": regex },
      { "answers.value": regex },
    ];
  }

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
  const skip = (pageNum - 1) * limitNum;

  const sortFieldMap: Record<string, string> = {
    submittedAt: "submittedAt",
    name: "candidateInformation.fullName",
    status: "status",
  };
  const resolvedSortField = sortFieldMap[sortBy] || "submittedAt";
  const resolvedSortDir = sortOrder === "asc" ? 1 : -1;

  const [applications, filteredTotal, statusAgg, latestForm] = await Promise.all([
    JobApplication.find(query)
      .sort({ [resolvedSortField]: resolvedSortDir })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    JobApplication.countDocuments(query),
    JobApplication.aggregate([
      { $match: { jobId: objectJobId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    ApplicationForm.findOne({ jobId: objectJobId })
      .sort({ published: -1, version: -1 })
      .lean(),
  ]);

  const counts: Record<string, number> = {
    total: 0,
    pending: 0,
    New: 0,
    "Under Review": 0,
    Shortlisted: 0,
    "Interview Scheduled": 0,
    Selected: 0,
    Rejected: 0,
    Hired: 0,
  };

  for (const row of statusAgg) {
    const st = String(row._id);
    const c = Number(row.count || 0);
    counts.total += c;
    counts[st] = c;
    if (st === "New" || st === "Under Review") {
      counts.pending += c;
    }
  }

  // Adaptive columns based on the job's configured form fields
  const formFields = latestForm?.fields?.filter((f: any) => f.enabled !== false) || [];
  const hasQualification = formFields.some(
    (f: any) =>
      f.standardKey === "qualification" || f.label.toLowerCase().includes("qualification")
  );
  const hasExperience = formFields.some(
    (f: any) =>
      f.standardKey === "totalExperience" ||
      f.standardKey === "relevantExperience" ||
      f.type === "experience_select" ||
      f.label.toLowerCase().includes("experience")
  );
  const customPreviewFields = formFields
    .filter(
      (f: any) =>
        !["fullName", "email", "phone", "resume", "qualification", "totalExperience"].includes(
          f.standardKey || ""
        ) &&
        !["long_text", "file_upload", "resume_upload"].includes(f.type)
    )
    .slice(0, 2)
    .map((f: any) => ({ fieldId: f.fieldId, label: f.label, type: f.type }));

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        job,
        stats: counts,
        adaptiveSchema: {
          hasQualification,
          hasExperience,
          customPreviewFields,
        },
        applications,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: filteredTotal,
          totalPages: Math.max(Math.ceil(filteredTotal / limitNum), 1),
        },
      },
      "Position applications retrieved successfully"
    )
  );
});

export const getApplicationDetails = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const applicationId = paramStr(req.params.applicationId);
    if (!mongoose.Types.ObjectId.isValid(applicationId)) {
      throw new ApiError(400, "Invalid application ID");
    }

    const application = await JobApplication.findById(applicationId).lean();
    if (!application) {
      throw new ApiError(404, "Candidate application not found");
    }

    const [job, statusHistory, notes, formVersionDoc] = await Promise.all([
      Career.findById(application.jobId).lean(),
      ApplicationStatusHistory.find({ applicationId }).sort({ timestamp: -1 }).lean(),
      ApplicationNote.find({ applicationId }).sort({ createdAt: -1 }).lean(),
      ApplicationForm.findOne({
        jobId: application.jobId,
        version: application.formVersion,
      }).lean(),
    ]);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          application,
          job,
          formVersion: formVersionDoc,
          statusHistory,
          notes,
        },
        "Candidate application details retrieved"
      )
    );
  }
);

export const updateApplicationStatus = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const applicationId = paramStr(req.params.applicationId);
    if (!mongoose.Types.ObjectId.isValid(applicationId)) {
      throw new ApiError(400, "Invalid application ID");
    }

    const { status: newStatus, reason } = req.body;

    const application = await JobApplication.findById(applicationId);
    if (!application) {
      throw new ApiError(404, "Candidate application not found");
    }

    const previousStatus = application.status;
    application.status = newStatus;
    application.updatedBy = req.user?.userId
      ? new mongoose.Types.ObjectId(req.user.userId)
      : undefined;
    await application.save();

    const historyEntry = await ApplicationStatusHistory.create({
      applicationId: application._id,
      jobId: application.jobId,
      previousStatus,
      newStatus,
      changedBy: req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : null,
      changedByName: req.user?.name || req.user?.email || "Admin",
      reason: reason || "",
      timestamp: new Date(),
    });

    await logRecruitmentAudit(req, "RECRUITMENT_APPLICATION_STATUS_UPDATED", {
      applicationId: application._id,
      applicationReference: application.applicationReference,
      jobId: application.jobId,
      previousStatus,
      newStatus,
    });

    emitDashboardRefresh();

    return res.status(200).json(
      new ApiResponse(
        200,
        { application, historyEntry },
        `Application status updated to ${newStatus}`
      )
    );
  }
);

export const addApplicationNote = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const applicationId = paramStr(req.params.applicationId);
    if (!mongoose.Types.ObjectId.isValid(applicationId)) {
      throw new ApiError(400, "Invalid application ID");
    }

    const application = await JobApplication.findById(applicationId).lean();
    if (!application) {
      throw new ApiError(404, "Candidate application not found");
    }

    const noteDoc = await ApplicationNote.create({
      applicationId: application._id,
      jobId: application.jobId,
      adminId: req.user?.userId,
      adminName: req.user?.name || req.user?.email || "Admin",
      note: req.body.note,
    });

    await logRecruitmentAudit(req, "RECRUITMENT_NOTE_ADDED", {
      applicationId: application._id,
      applicationReference: application.applicationReference,
      noteId: noteDoc._id,
    });

    return res.status(201).json(new ApiResponse(201, noteDoc, "Internal note added"));
  }
);

export const deleteApplicationNote = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const applicationId = paramStr(req.params.applicationId);
    const noteId = paramStr(req.params.noteId);
    if (
      !mongoose.Types.ObjectId.isValid(applicationId) ||
      !mongoose.Types.ObjectId.isValid(noteId)
    ) {
      throw new ApiError(400, "Invalid identifier");
    }

    const deleted = await ApplicationNote.findOneAndDelete({
      _id: noteId,
      applicationId,
    });
    if (!deleted) {
      throw new ApiError(404, "Note not found");
    }

    await logRecruitmentAudit(req, "RECRUITMENT_NOTE_DELETED", {
      applicationId,
      noteId,
    });

    return res.status(200).json(new ApiResponse(200, null, "Internal note deleted"));
  }
);

export const deleteApplication = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const applicationId = paramStr(req.params.applicationId);
    if (!mongoose.Types.ObjectId.isValid(applicationId)) {
      throw new ApiError(400, "Invalid application ID");
    }

    const application = await JobApplication.findById(applicationId);
    if (!application) {
      throw new ApiError(404, "Candidate application not found");
    }

    for (const att of application.attachments || []) {
      deletePrivateRecruitmentFile(att.relativePath);
    }
    if (application.resumeFile?.relativePath) {
      deletePrivateRecruitmentFile(application.resumeFile.relativePath);
    }

    await Promise.all([
      ApplicationNote.deleteMany({ applicationId }),
      ApplicationStatusHistory.deleteMany({ applicationId }),
      JobApplication.findByIdAndDelete(applicationId),
    ]);

    await logRecruitmentAudit(req, "RECRUITMENT_APPLICATION_DELETED", {
      applicationId,
      applicationReference: application.applicationReference,
      jobId: application.jobId,
    });

    emitDashboardRefresh();

    return res
      .status(200)
      .json(new ApiResponse(200, null, "Candidate application deleted permanently"));
  }
);

export const downloadApplicationFile = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const applicationId = paramStr(req.params.applicationId);
    const fileId = paramStr(req.params.fileId);
    if (!mongoose.Types.ObjectId.isValid(applicationId)) {
      throw new ApiError(400, "Invalid application ID");
    }

    const application = await JobApplication.findById(applicationId).lean();
    if (!application) {
      throw new ApiError(404, "Candidate application not found");
    }

    let targetFile:
      | {
          fileId: string;
          originalName: string;
          relativePath: string;
          mimeType: string;
        }
      | null
      | undefined = null;

    if (!fileId || fileId === "resume") {
      targetFile =
        application.resumeFile ||
        application.attachments?.find((a) => a.isResume) ||
        application.attachments?.[0];
    } else {
      targetFile =
        application.attachments?.find((a) => a.fileId === fileId) ||
        (application.resumeFile?.fileId === fileId ? application.resumeFile : null);
    }

    if (!targetFile) {
      throw new ApiError(404, "Requested attachment could not be found");
    }

    const diskPath = resolvePrivateRecruitmentFilePath(targetFile.relativePath);
    if (!fs.existsSync(diskPath)) {
      throw new ApiError(404, "Stored document file no longer exists on server");
    }

    const wantsInline = String(req.query.inline || "").toLowerCase() === "true";
    const INLINE_PREVIEW_MIMES = new Set([
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/pjpeg",
      "image/webp",
      "text/plain",
    ]);
    const fileMime = (targetFile.mimeType || "application/octet-stream").toLowerCase();
    const useInline = wantsInline && INLINE_PREVIEW_MIMES.has(fileMime);

    await logRecruitmentAudit(
      req,
      useInline ? "RECRUITMENT_RESUME_PREVIEWED" : "RECRUITMENT_RESUME_DOWNLOADED",
      {
        applicationId: application._id,
        applicationReference: application.applicationReference,
        fileId: targetFile.fileId,
        originalName: targetFile.originalName,
      }
    );

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Content-Type", targetFile.mimeType || "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      `${useInline ? "inline" : "attachment"}; filename="${encodeURIComponent(
        targetFile.originalName
      )}"`
    );

    return res.sendFile(diskPath);
  }
);

// ============================================================================
// PUBLIC CANDIDATE ENDPOINTS (NO AUTH, STRICTLY ISOLATED BY TOKEN)
// ============================================================================

export const getPublicCareersList = asyncHandler(async (_req: Request, res: Response) => {
  const now = new Date();
  const jobs = await Career.find({
    status: "active",
    linkActive: true,
    publishedFormVersion: { $gt: 0 },
    $and: [
      { $or: [{ applicationDeadline: null }, { applicationDeadline: { $gte: now } }] },
      { $or: [{ linkExpiresAt: null }, { linkExpiresAt: { $gte: now } }] },
    ],
  })
    .sort({ createdAt: -1 })
    .select(
      "title department location employmentType workArrangement experienceRequirement openingsCount applicationDeadline applicationToken showDescriptionOnPublicForm description"
    )
    .lean();

  const publicJobs = jobs.map((j: any) => ({
    title: j.title,
    department: j.department,
    location: j.location,
    employmentType: j.employmentType,
    workArrangement: j.workArrangement,
    experienceRequirement: j.experienceRequirement,
    openingsCount: j.openingsCount,
    applicationDeadline: j.applicationDeadline,
    applicationToken: j.applicationToken,
    description: j.showDescriptionOnPublicForm ? j.description : undefined,
  }));

  return res
    .status(200)
    .json(new ApiResponse(200, publicJobs, "Open positions retrieved successfully"));
});

export const getPublicJobFormByToken = asyncHandler(async (req: Request, res: Response) => {
  const token = paramStr(req.params.token);
  if (!token || !/^[a-zA-Z0-9_-]{8,140}$/.test(token)) {
    throw new ApiError(404, "Invalid job application link.");
  }

  const job = await Career.findOne({ applicationToken: token }).lean();
  const availability = checkJobPublicAvailability(job);

  if (!availability.available) {
    return res.status(availability.code).json({
      success: false,
      statusCode: availability.code,
      message: availability.message,
      data: {
        available: false,
        reason: availability.reason,
        jobTitle: job && job.status !== "draft" ? job.title : undefined,
      },
    });
  }

  const publishedForm = await ApplicationForm.findOne({
    jobId: job!._id,
    version: job!.publishedFormVersion,
    published: true,
  }).lean();

  if (!publishedForm) {
    return res.status(403).json({
      success: false,
      statusCode: 403,
      message: "The application form for this position is not published yet.",
      data: { available: false, reason: "unpublished" },
    });
  }

  const enabledFields = (publishedForm.fields || [])
    .filter((f) => f.enabled !== false)
    .sort((a, b) => a.order - b.order);

  // Return ONLY public job details and enabled form fields — zero internal IDs or candidate data
  const payload: Record<string, any> = {
    available: true,
    job: {
      title: job!.title,
      department: job!.department,
      location: job!.location,
      employmentType: job!.employmentType,
      workArrangement: job!.workArrangement,
      experienceRequirement: job!.experienceRequirement,
      openingsCount: job!.openingsCount,
      applicationDeadline: job!.applicationDeadline,
      showDescriptionOnPublicForm: job!.showDescriptionOnPublicForm,
      ...(job!.showDescriptionOnPublicForm
        ? {
            description: job!.description,
            responsibilities: job!.responsibilities,
            requiredSkills: job!.requiredSkills,
            qualifications: job!.qualifications,
          }
        : {}),
    },
    form: {
      version: publishedForm.version,
      fields: enabledFields,
    },
  };

  return res
    .status(200)
    .json(new ApiResponse(200, payload, "Public application form loaded"));
});

export const submitPublicJobApplication = asyncHandler(async (req: Request, res: Response) => {
  const token = paramStr(req.params.token);
  if (!token || !/^[a-zA-Z0-9_-]{8,140}$/.test(token)) {
    throw new ApiError(404, "Invalid job application link.");
  }

  const job = await Career.findOne({ applicationToken: token });
  const availability = checkJobPublicAvailability(job);
  if (!availability.available) {
    throw new ApiError(availability.code, availability.message);
  }

  const publishedForm = await ApplicationForm.findOne({
    jobId: job!._id,
    version: job!.publishedFormVersion,
    published: true,
  }).lean();

  if (!publishedForm) {
    throw new ApiError(403, "This application form is not currently published.");
  }

  // Parse answers payload cleanly
  let rawAnswers: Record<string, any> = {};
  if (typeof req.body?.answers === "string") {
    try {
      rawAnswers = JSON.parse(req.body.answers);
    } catch {
      throw new ApiError(400, "Malformed application answers payload.");
    }
  } else if (req.body?.answers && typeof req.body.answers === "object") {
    rawAnswers = req.body.answers;
  } else if (req.body && typeof req.body === "object") {
    rawAnswers = req.body;
  }

  // Map uploaded files by fieldId (supports fieldname "file_<fieldId>" or "<fieldId>")
  const filesByFieldId = new Map<string, Express.Multer.File>();
  const uploadedFiles = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
  for (const file of uploadedFiles) {
    const key = file.fieldname.startsWith("file_")
      ? file.fieldname.slice("file_".length)
      : file.fieldname;
    if (!filesByFieldId.has(key)) {
      filesByFieldId.set(key, file);
    }
  }

  const validation = validateCandidateSubmission(
    publishedForm.fields,
    rawAnswers,
    filesByFieldId
  );

  if (validation.errors.length > 0) {
    throw new ApiError(400, validation.errors[0].message, validation.errors);
  }

  // Duplicate application detection scoped per job position
  const normalizedEmail = validation.candidateInformation.email;
  const normalizedPhone = validation.candidateInformation.phone;
  if (normalizedEmail) {
    const existingByEmail = await JobApplication.findOne({
      jobId: job!._id,
      "candidateInformation.email": normalizedEmail,
    })
      .select("applicationReference")
      .lean();

    if (existingByEmail) {
      throw new ApiError(
        409,
        `An application with email "${normalizedEmail}" has already been submitted for ${job!.title} (Ref: ${existingByEmail.applicationReference}).`
      );
    }
  } else if (normalizedPhone) {
    const existingByPhone = await JobApplication.findOne({
      jobId: job!._id,
      "candidateInformation.phone": normalizedPhone,
    })
      .select("applicationReference")
      .lean();

    if (existingByPhone) {
      throw new ApiError(
        409,
        `An application with this phone number has already been submitted for ${job!.title} (Ref: ${existingByPhone.applicationReference}).`
      );
    }
  }

  // Persist uploaded files into private non-public storage
  const savedAttachments: IApplicationAttachment[] = [];
  let resumeFile: any = null;
  const savedPathsForRollback: string[] = [];

  try {
    for (const item of validation.validatedFiles) {
      const saved = savePrivateRecruitmentFile(String(job!._id), item.file);
      savedPathsForRollback.push(saved.relativePath);
      const isResume =
        item.field.type === "resume_upload" || item.field.standardKey === "resume";

      const attachmentRecord: IApplicationAttachment = {
        fileId: saved.fileId,
        fieldId: item.field.fieldId,
        fieldLabel: item.field.label,
        originalName: saved.originalName,
        storedName: saved.storedName,
        relativePath: saved.relativePath,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        isResume,
        uploadedAt: new Date(),
      };
      savedAttachments.push(attachmentRecord);

      if (isResume && !resumeFile) {
        resumeFile = {
          fileId: saved.fileId,
          originalName: saved.originalName,
          storedName: saved.storedName,
          relativePath: saved.relativePath,
          mimeType: saved.mimeType,
          sizeBytes: saved.sizeBytes,
        };
      }
    }

    const applicationReference = await generateUniqueApplicationReference();

    const createdApplication = await JobApplication.create({
      applicationReference,
      jobId: job!._id,
      formVersion: publishedForm.version,
      candidateInformation: validation.candidateInformation,
      answers: validation.sanitizedAnswers,
      attachments: savedAttachments,
      resumeFile,
      status: "New",
      submittedAt: new Date(),
      submissionMeta: {
        ipAddress: req.ip || "unknown",
        userAgent: (req.get("user-agent") || "Unknown").slice(0, 300),
        source: "public-careers-link",
      },
    });

    await ApplicationStatusHistory.create({
      applicationId: createdApplication._id,
      jobId: job!._id,
      previousStatus: null,
      newStatus: "New",
      changedBy: null,
      changedByName: "Candidate Self-Submission",
      reason: "Initial application submitted",
      timestamp: createdApplication.submittedAt,
    });

    // Send confirmation email asynchronously without blocking or failing submission
    if (normalizedEmail) {
      const safeName = validation.candidateInformation.fullName.replace(/[<>]/g, "");
      const safeTitle = job!.title.replace(/[<>]/g, "");
      sendEmail({
        to: normalizedEmail,
        subject: `Application Received: ${safeTitle} - Softverra Technologies (${applicationReference})`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a; margin-top: 0;">Application Received</h2>
            <p style="color: #334155;">Hello <strong>${safeName}</strong>,</p>
            <p style="color: #475569;">Thank you for applying for the <strong>${safeTitle}</strong> position at Softverra Technologies.</p>
            <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin: 20px 0;">
              <div style="font-size: 12px; color: #64748b; text-transform: uppercase;">Application Reference</div>
              <div style="font-size: 18px; font-weight: 800; color: #2563eb; margin-top: 4px;">${applicationReference}</div>
            </div>
            <p style="color: #475569; font-size: 14px;">Our recruitment team will review your profile and reach out if your qualifications match our requirements.</p>
            <p style="color: #94a3b8; font-size: 12px; margin-top: 24px;">&copy; ${new Date().getFullYear()} Softverra Technologies</p>
          </div>
        `,
      }).catch(() => {});
    }

    emitDashboardRefresh();

    return res.status(201).json(
      new ApiResponse(
        201,
        {
          applicationReference: createdApplication.applicationReference,
          submittedAt: createdApplication.submittedAt,
          jobTitle: job!.title,
          department: job!.department,
          candidateName: validation.candidateInformation.fullName,
        },
        "Your application has been submitted successfully"
      )
    );
  } catch (err) {
    for (const rel of savedPathsForRollback) {
      deletePrivateRecruitmentFile(rel);
    }
    throw err;
  }
});
