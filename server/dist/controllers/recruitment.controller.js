"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitPublicJobApplication = exports.getPublicJobFormByToken = exports.getPublicCareersList = exports.downloadApplicationFile = exports.deleteApplication = exports.deleteApplicationNote = exports.addApplicationNote = exports.updateApplicationStatus = exports.getApplicationDetails = exports.getJobApplications = exports.publishJobForm = exports.saveJobFormDraft = exports.getJobFormBuilderData = exports.deleteJobPosition = exports.updateJobLinkConfig = exports.updateJobPosition = exports.getJobPositionById = exports.createJobPosition = exports.getAllJobPositions = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = __importDefault(require("fs"));
const career_model_js_1 = require("../models/career.model.js");
const application_form_model_js_1 = require("../models/application-form.model.js");
const job_application_model_js_1 = require("../models/job-application.model.js");
const application_status_history_model_js_1 = require("../models/application-status-history.model.js");
const application_note_model_js_1 = require("../models/application-note.model.js");
const audit_log_model_js_1 = require("../models/audit-log.model.js");
const recruitment_constants_js_1 = require("../constants/recruitment.constants.js");
const recruitment_storage_helper_js_1 = require("../helpers/recruitment-storage.helper.js");
const recruitment_validation_js_1 = require("../validations/recruitment.validation.js");
const email_service_js_1 = require("../services/email.service.js");
const api_error_js_1 = require("../utils/api-error.js");
const api_response_js_1 = require("../utils/api-response.js");
const async_handler_js_1 = require("../utils/async-handler.js");
const index_js_1 = require("../socket/index.js");
const paramStr = (v) => Array.isArray(v) ? v[0] || "" : v || "";
const logRecruitmentAudit = async (req, action, details) => {
    try {
        await audit_log_model_js_1.AuditLog.create({
            userId: req.user?.userId,
            action,
            ipAddress: req.ip || "127.0.0.1",
            userAgent: req.get("user-agent") || "Unknown",
            details,
        });
    }
    catch (err) {
        console.warn("Recruitment audit log warning:", err);
    }
};
const emitDashboardRefresh = () => {
    try {
        (0, index_js_1.getIO)().to("admin_room").emit("dashboard_update");
    }
    catch { }
};
const normalizeFormFields = (fields) => {
    const seenIds = new Set();
    return fields.map((f, idx) => {
        let fieldId = String(f.fieldId || `field_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
        while (seenIds.has(fieldId)) {
            fieldId = `${fieldId}_${crypto_1.default.randomBytes(2).toString("hex")}`;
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
                ? f.options.map((o) => String(o).trim()).filter(Boolean)
                : [],
            validation: f.validation || undefined,
        };
    });
};
const checkJobPublicAvailability = (job) => {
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
            message: job.status === "paused"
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
    return { available: true };
};
const generateUniqueApplicationReference = async () => {
    const year = new Date().getFullYear();
    for (let i = 0; i < 6; i++) {
        const code = crypto_1.default.randomInt(100000, 999999);
        const ref = `NVX-APP-${year}-${code}`;
        const exists = await job_application_model_js_1.JobApplication.exists({ applicationReference: ref });
        if (!exists)
            return ref;
    }
    return `NVX-APP-${year}-${crypto_1.default.randomBytes(4).toString("hex").toUpperCase()}`;
};
// ============================================================================
// ADMIN ENDPOINTS
// ============================================================================
exports.getAllJobPositions = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const [jobs, statusStatsAgg, forms] = await Promise.all([
        career_model_js_1.Career.find().sort({ createdAt: -1 }).lean(),
        job_application_model_js_1.JobApplication.aggregate([
            {
                $group: {
                    _id: { jobId: "$jobId", status: "$status" },
                    count: { $sum: 1 },
                },
            },
        ]),
        application_form_model_js_1.ApplicationForm.find().sort({ version: -1 }).lean(),
    ]);
    const statsMap = new Map();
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
        const entry = statsMap.get(jId);
        entry.total += count;
        if (status === "New") {
            entry.newCount += count;
            entry.pending += count;
        }
        else if (status === "Under Review") {
            entry.underReview += count;
            entry.pending += count;
        }
        else if (status === "Shortlisted") {
            entry.shortlisted += count;
        }
        else if (status === "Interview Scheduled") {
            entry.interviewScheduled += count;
        }
        else if (status === "Selected") {
            entry.selected += count;
        }
        else if (status === "Rejected") {
            entry.rejected += count;
        }
        else if (status === "Hired") {
            entry.hired += count;
        }
    }
    const latestPublishedFormMap = new Map();
    const latestDraftFormMap = new Map();
    for (const form of forms) {
        const jId = String(form.jobId);
        if (form.published && !latestPublishedFormMap.has(jId)) {
            latestPublishedFormMap.set(jId, form);
        }
        if (!latestDraftFormMap.has(jId)) {
            latestDraftFormMap.set(jId, form);
        }
    }
    const enriched = jobs.map((job) => {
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
        const enabledFieldsCount = (publishedForm || latestForm)?.fields?.filter((f) => f.enabled !== false).length || 0;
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
        .json(new api_response_js_1.ApiResponse(200, enriched, "Job positions retrieved successfully"));
});
exports.createJobPosition = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { title, department, description, responsibilities, requiredSkills, requirements, qualifications, experienceRequirement, employmentType, workArrangement, location, salaryRange, openingsCount, applicationDeadline, linkExpiresAt, status, linkActive, showDescriptionOnPublicForm, templateKey, } = req.body;
    const applicationToken = (0, career_model_js_1.generatePermanentJobToken)(title);
    const slug = (0, career_model_js_1.generateJobSlug)(title);
    const job = await career_model_js_1.Career.create({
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
        showDescriptionOnPublicForm: showDescriptionOnPublicForm !== undefined ? showDescriptionOnPublicForm : true,
        publishedFormVersion: 0,
        createdBy: req.user?.userId,
        updatedBy: req.user?.userId,
    });
    const chosenTemplate = (templateKey && recruitment_constants_js_1.RECRUITMENT_TEMPLATES[templateKey]) || recruitment_constants_js_1.RECRUITMENT_TEMPLATES.standard;
    const initialFields = normalizeFormFields(chosenTemplate.fields || []);
    await application_form_model_js_1.ApplicationForm.create({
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
        .json(new api_response_js_1.ApiResponse(201, job, "Job position created successfully"));
});
exports.getJobPositionById = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const jobId = paramStr(req.params.jobId);
    if (!mongoose_1.default.Types.ObjectId.isValid(jobId)) {
        throw new api_error_js_1.ApiError(400, "Invalid job position ID");
    }
    const job = await career_model_js_1.Career.findById(jobId).lean();
    if (!job) {
        throw new api_error_js_1.ApiError(404, "Job position not found");
    }
    const [forms, totalApps] = await Promise.all([
        application_form_model_js_1.ApplicationForm.find({ jobId }).sort({ version: -1 }).lean(),
        job_application_model_js_1.JobApplication.countDocuments({ jobId }),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        job,
        totalApplications: totalApps,
        forms,
    }, "Job position details retrieved"));
});
exports.updateJobPosition = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const jobId = paramStr(req.params.jobId);
    if (!mongoose_1.default.Types.ObjectId.isValid(jobId)) {
        throw new api_error_js_1.ApiError(400, "Invalid job position ID");
    }
    const job = await career_model_js_1.Career.findById(jobId);
    if (!job) {
        throw new api_error_js_1.ApiError(404, "Job position not found");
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
    ];
    for (const key of updatableFields) {
        if (req.body[key] !== undefined) {
            job[key] = req.body[key];
        }
    }
    if (req.body.title) {
        job.slug = (0, career_model_js_1.generateJobSlug)(req.body.title);
    }
    if (req.body.experienceRequirement) {
        job.experienceLevel = req.body.experienceRequirement;
    }
    if (req.body.employmentType) {
        job.type = (["Full-Time", "Part-Time", "Contract", "Remote"].includes(req.body.employmentType)
            ? req.body.employmentType
            : "Full-Time");
    }
    if (req.body.status !== undefined) {
        job.isOpen = req.body.status === "active";
    }
    job.updatedBy = req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined;
    await job.save();
    await logRecruitmentAudit(req, "RECRUITMENT_JOB_UPDATED", {
        jobId: job._id,
        title: job.title,
        status: job.status,
    });
    emitDashboardRefresh();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, job, "Job position updated successfully"));
});
exports.updateJobLinkConfig = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const jobId = paramStr(req.params.jobId);
    if (!mongoose_1.default.Types.ObjectId.isValid(jobId)) {
        throw new api_error_js_1.ApiError(400, "Invalid job position ID");
    }
    const job = await career_model_js_1.Career.findById(jobId);
    if (!job) {
        throw new api_error_js_1.ApiError(404, "Job position not found");
    }
    const { linkActive, status, applicationDeadline, linkExpiresAt, showDescriptionOnPublicForm, regenerateToken, } = req.body;
    if (typeof linkActive === "boolean")
        job.linkActive = linkActive;
    if (status !== undefined) {
        job.status = status;
        job.isOpen = status === "active";
    }
    if (applicationDeadline !== undefined)
        job.applicationDeadline = applicationDeadline;
    if (linkExpiresAt !== undefined)
        job.linkExpiresAt = linkExpiresAt;
    if (typeof showDescriptionOnPublicForm === "boolean") {
        job.showDescriptionOnPublicForm = showDescriptionOnPublicForm;
    }
    if (regenerateToken === true) {
        job.applicationToken = (0, career_model_js_1.generatePermanentJobToken)(job.title);
    }
    job.updatedBy = req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined;
    await job.save();
    await logRecruitmentAudit(req, "RECRUITMENT_LINK_UPDATED", {
        jobId: job._id,
        linkActive: job.linkActive,
        status: job.status,
        tokenRegenerated: Boolean(regenerateToken),
    });
    emitDashboardRefresh();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, job, "Application link configuration updated"));
});
exports.deleteJobPosition = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const jobId = paramStr(req.params.jobId);
    if (!mongoose_1.default.Types.ObjectId.isValid(jobId)) {
        throw new api_error_js_1.ApiError(400, "Invalid job position ID");
    }
    const job = await career_model_js_1.Career.findById(jobId);
    if (!job) {
        throw new api_error_js_1.ApiError(404, "Job position not found");
    }
    const appCount = await job_application_model_js_1.JobApplication.countDocuments({ jobId });
    if (appCount > 0 && req.query.confirm !== "true") {
        throw new api_error_js_1.ApiError(400, `Safeguard active: This position has ${appCount} candidate application(s). Pass ?confirm=true after verifying deletion.`);
    }
    await Promise.all([
        application_note_model_js_1.ApplicationNote.deleteMany({ jobId }),
        application_status_history_model_js_1.ApplicationStatusHistory.deleteMany({ jobId }),
        job_application_model_js_1.JobApplication.deleteMany({ jobId }),
        application_form_model_js_1.ApplicationForm.deleteMany({ jobId }),
        career_model_js_1.Career.findByIdAndDelete(jobId),
    ]);
    (0, recruitment_storage_helper_js_1.deleteJobPrivateStorage)(jobId);
    await logRecruitmentAudit(req, "RECRUITMENT_JOB_DELETED", {
        jobId,
        title: job.title,
        deletedApplicationsCount: appCount,
    });
    emitDashboardRefresh();
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, null, "Job position and associated records deleted successfully"));
});
// ============================================================================
// FORM BUILDER ENDPOINTS
// ============================================================================
exports.getJobFormBuilderData = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const jobId = paramStr(req.params.jobId);
    if (!mongoose_1.default.Types.ObjectId.isValid(jobId)) {
        throw new api_error_js_1.ApiError(400, "Invalid job position ID");
    }
    const job = await career_model_js_1.Career.findById(jobId).lean();
    if (!job) {
        throw new api_error_js_1.ApiError(404, "Job position not found");
    }
    const forms = await application_form_model_js_1.ApplicationForm.find({ jobId }).sort({ version: -1 }).lean();
    let draftForm = forms.find((f) => !f.published);
    const latestPublishedForm = forms.find((f) => f.published) || null;
    if (!draftForm) {
        if (latestPublishedForm) {
            draftForm = {
                ...latestPublishedForm,
                isDraft: true,
            };
        }
        else {
            const created = await application_form_model_js_1.ApplicationForm.create({
                jobId,
                version: 1,
                fields: normalizeFormFields(recruitment_constants_js_1.RECRUITMENT_TEMPLATES.standard.fields),
                published: false,
                isDraft: true,
                createdBy: req.user?.userId,
                updatedBy: req.user?.userId,
            });
            draftForm = created.toObject();
        }
    }
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        job,
        draftForm,
        publishedForm: latestPublishedForm,
        versions: forms.map((f) => ({
            version: f.version,
            published: f.published,
            publishedAt: f.publishedAt,
            fieldsCount: f.fields?.length || 0,
            enabledCount: f.fields?.filter((fld) => fld.enabled !== false).length || 0,
            updatedAt: f.updatedAt,
        })),
        standardFields: recruitment_constants_js_1.STANDARD_CANDIDATE_FIELDS,
        templates: Object.entries(recruitment_constants_js_1.RECRUITMENT_TEMPLATES).map(([key, tpl]) => ({
            key,
            name: tpl.name,
            description: tpl.description,
            fields: tpl.fields,
        })),
    }, "Form builder configuration retrieved"));
});
exports.saveJobFormDraft = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const jobId = paramStr(req.params.jobId);
    if (!mongoose_1.default.Types.ObjectId.isValid(jobId)) {
        throw new api_error_js_1.ApiError(400, "Invalid job position ID");
    }
    const job = await career_model_js_1.Career.findById(jobId);
    if (!job) {
        throw new api_error_js_1.ApiError(404, "Job position not found");
    }
    const normalizedFields = normalizeFormFields(req.body.fields || []);
    const existingDraft = await application_form_model_js_1.ApplicationForm.findOne({ jobId, published: false }).sort({
        version: -1,
    });
    let savedDraft;
    if (existingDraft) {
        existingDraft.fields = normalizedFields;
        existingDraft.updatedBy = req.user?.userId
            ? new mongoose_1.default.Types.ObjectId(req.user.userId)
            : undefined;
        savedDraft = await existingDraft.save();
    }
    else {
        const latestForm = await application_form_model_js_1.ApplicationForm.findOne({ jobId }).sort({ version: -1 }).lean();
        const nextVersion = latestForm ? latestForm.version + 1 : 1;
        savedDraft = await application_form_model_js_1.ApplicationForm.create({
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
        .json(new api_response_js_1.ApiResponse(200, savedDraft, "Application form draft saved successfully"));
});
exports.publishJobForm = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const jobId = paramStr(req.params.jobId);
    if (!mongoose_1.default.Types.ObjectId.isValid(jobId)) {
        throw new api_error_js_1.ApiError(400, "Invalid job position ID");
    }
    const job = await career_model_js_1.Career.findById(jobId);
    if (!job) {
        throw new api_error_js_1.ApiError(404, "Job position not found");
    }
    const normalizedFields = normalizeFormFields(req.body.fields || []);
    const enabledFields = normalizedFields.filter((f) => f.enabled !== false);
    if (enabledFields.length === 0) {
        throw new api_error_js_1.ApiError(400, "At least one enabled question is required before publishing the application form.");
    }
    // Always preserve previously published versions intact if applications exist or a published form exists.
    const existingDraft = await application_form_model_js_1.ApplicationForm.findOne({ jobId, published: false }).sort({
        version: -1,
    });
    const latestForm = await application_form_model_js_1.ApplicationForm.findOne({ jobId }).sort({ version: -1 }).lean();
    let publishedForm;
    if (existingDraft) {
        existingDraft.fields = normalizedFields;
        existingDraft.published = true;
        existingDraft.isDraft = false;
        existingDraft.publishedAt = new Date();
        existingDraft.updatedBy = req.user?.userId
            ? new mongoose_1.default.Types.ObjectId(req.user.userId)
            : undefined;
        publishedForm = await existingDraft.save();
    }
    else {
        const nextVersion = latestForm ? latestForm.version + 1 : 1;
        publishedForm = await application_form_model_js_1.ApplicationForm.create({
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
    job.updatedBy = req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : undefined;
    await job.save();
    await logRecruitmentAudit(req, "RECRUITMENT_FORM_PUBLISHED", {
        jobId,
        title: job.title,
        version: publishedForm.version,
        enabledFieldsCount: enabledFields.length,
    });
    emitDashboardRefresh();
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        job,
        publishedForm,
    }, `Application form v${publishedForm.version} published successfully`));
});
// ============================================================================
// ADMIN POSITION-WISE CANDIDATE MANAGEMENT
// ============================================================================
exports.getJobApplications = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const jobId = paramStr(req.params.jobId);
    if (!mongoose_1.default.Types.ObjectId.isValid(jobId)) {
        throw new api_error_js_1.ApiError(400, "Invalid job position ID");
    }
    const job = await career_model_js_1.Career.findById(jobId).lean();
    if (!job) {
        throw new api_error_js_1.ApiError(404, "Job position not found");
    }
    const { search = "", status = "all", dateFrom, dateTo, sortBy = "submittedAt", sortOrder = "desc", page = "1", limit = "50", } = req.query;
    const objectJobId = new mongoose_1.default.Types.ObjectId(jobId);
    const query = { jobId: objectJobId };
    if (status && status !== "all" && recruitment_constants_js_1.APPLICATION_STATUSES.includes(status)) {
        query.status = status;
    }
    if (dateFrom || dateTo) {
        query.submittedAt = {};
        if (dateFrom) {
            const start = new Date(dateFrom);
            if (!Number.isNaN(start.getTime()))
                query.submittedAt.$gte = start;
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
    const sortFieldMap = {
        submittedAt: "submittedAt",
        name: "candidateInformation.fullName",
        status: "status",
    };
    const resolvedSortField = sortFieldMap[sortBy] || "submittedAt";
    const resolvedSortDir = sortOrder === "asc" ? 1 : -1;
    const [applications, filteredTotal, statusAgg, latestForm] = await Promise.all([
        job_application_model_js_1.JobApplication.find(query)
            .sort({ [resolvedSortField]: resolvedSortDir })
            .skip(skip)
            .limit(limitNum)
            .lean(),
        job_application_model_js_1.JobApplication.countDocuments(query),
        job_application_model_js_1.JobApplication.aggregate([
            { $match: { jobId: objectJobId } },
            { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
        application_form_model_js_1.ApplicationForm.findOne({ jobId: objectJobId })
            .sort({ published: -1, version: -1 })
            .lean(),
    ]);
    const counts = {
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
    const formFields = latestForm?.fields?.filter((f) => f.enabled !== false) || [];
    const hasQualification = formFields.some((f) => f.standardKey === "qualification" || f.label.toLowerCase().includes("qualification"));
    const hasExperience = formFields.some((f) => f.standardKey === "totalExperience" ||
        f.standardKey === "relevantExperience" ||
        f.type === "experience_select" ||
        f.label.toLowerCase().includes("experience"));
    const customPreviewFields = formFields
        .filter((f) => !["fullName", "email", "phone", "resume", "qualification", "totalExperience"].includes(f.standardKey || "") &&
        !["long_text", "file_upload", "resume_upload"].includes(f.type))
        .slice(0, 2)
        .map((f) => ({ fieldId: f.fieldId, label: f.label, type: f.type }));
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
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
    }, "Position applications retrieved successfully"));
});
exports.getApplicationDetails = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const applicationId = paramStr(req.params.applicationId);
    if (!mongoose_1.default.Types.ObjectId.isValid(applicationId)) {
        throw new api_error_js_1.ApiError(400, "Invalid application ID");
    }
    const application = await job_application_model_js_1.JobApplication.findById(applicationId).lean();
    if (!application) {
        throw new api_error_js_1.ApiError(404, "Candidate application not found");
    }
    const [job, statusHistory, notes, formVersionDoc] = await Promise.all([
        career_model_js_1.Career.findById(application.jobId).lean(),
        application_status_history_model_js_1.ApplicationStatusHistory.find({ applicationId }).sort({ timestamp: -1 }).lean(),
        application_note_model_js_1.ApplicationNote.find({ applicationId }).sort({ createdAt: -1 }).lean(),
        application_form_model_js_1.ApplicationForm.findOne({
            jobId: application.jobId,
            version: application.formVersion,
        }).lean(),
    ]);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        application,
        job,
        formVersion: formVersionDoc,
        statusHistory,
        notes,
    }, "Candidate application details retrieved"));
});
exports.updateApplicationStatus = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const applicationId = paramStr(req.params.applicationId);
    if (!mongoose_1.default.Types.ObjectId.isValid(applicationId)) {
        throw new api_error_js_1.ApiError(400, "Invalid application ID");
    }
    const { status: newStatus, reason } = req.body;
    const application = await job_application_model_js_1.JobApplication.findById(applicationId);
    if (!application) {
        throw new api_error_js_1.ApiError(404, "Candidate application not found");
    }
    const previousStatus = application.status;
    application.status = newStatus;
    application.updatedBy = req.user?.userId
        ? new mongoose_1.default.Types.ObjectId(req.user.userId)
        : undefined;
    await application.save();
    const historyEntry = await application_status_history_model_js_1.ApplicationStatusHistory.create({
        applicationId: application._id,
        jobId: application.jobId,
        previousStatus,
        newStatus,
        changedBy: req.user?.userId ? new mongoose_1.default.Types.ObjectId(req.user.userId) : null,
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
    return res.status(200).json(new api_response_js_1.ApiResponse(200, { application, historyEntry }, `Application status updated to ${newStatus}`));
});
exports.addApplicationNote = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const applicationId = paramStr(req.params.applicationId);
    if (!mongoose_1.default.Types.ObjectId.isValid(applicationId)) {
        throw new api_error_js_1.ApiError(400, "Invalid application ID");
    }
    const application = await job_application_model_js_1.JobApplication.findById(applicationId).lean();
    if (!application) {
        throw new api_error_js_1.ApiError(404, "Candidate application not found");
    }
    const noteDoc = await application_note_model_js_1.ApplicationNote.create({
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
    return res.status(201).json(new api_response_js_1.ApiResponse(201, noteDoc, "Internal note added"));
});
exports.deleteApplicationNote = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const applicationId = paramStr(req.params.applicationId);
    const noteId = paramStr(req.params.noteId);
    if (!mongoose_1.default.Types.ObjectId.isValid(applicationId) ||
        !mongoose_1.default.Types.ObjectId.isValid(noteId)) {
        throw new api_error_js_1.ApiError(400, "Invalid identifier");
    }
    const deleted = await application_note_model_js_1.ApplicationNote.findOneAndDelete({
        _id: noteId,
        applicationId,
    });
    if (!deleted) {
        throw new api_error_js_1.ApiError(404, "Note not found");
    }
    await logRecruitmentAudit(req, "RECRUITMENT_NOTE_DELETED", {
        applicationId,
        noteId,
    });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, null, "Internal note deleted"));
});
exports.deleteApplication = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const applicationId = paramStr(req.params.applicationId);
    if (!mongoose_1.default.Types.ObjectId.isValid(applicationId)) {
        throw new api_error_js_1.ApiError(400, "Invalid application ID");
    }
    const application = await job_application_model_js_1.JobApplication.findById(applicationId);
    if (!application) {
        throw new api_error_js_1.ApiError(404, "Candidate application not found");
    }
    for (const att of application.attachments || []) {
        (0, recruitment_storage_helper_js_1.deletePrivateRecruitmentFile)(att.relativePath);
    }
    if (application.resumeFile?.relativePath) {
        (0, recruitment_storage_helper_js_1.deletePrivateRecruitmentFile)(application.resumeFile.relativePath);
    }
    await Promise.all([
        application_note_model_js_1.ApplicationNote.deleteMany({ applicationId }),
        application_status_history_model_js_1.ApplicationStatusHistory.deleteMany({ applicationId }),
        job_application_model_js_1.JobApplication.findByIdAndDelete(applicationId),
    ]);
    await logRecruitmentAudit(req, "RECRUITMENT_APPLICATION_DELETED", {
        applicationId,
        applicationReference: application.applicationReference,
        jobId: application.jobId,
    });
    emitDashboardRefresh();
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, null, "Candidate application deleted permanently"));
});
exports.downloadApplicationFile = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const applicationId = paramStr(req.params.applicationId);
    const fileId = paramStr(req.params.fileId);
    if (!mongoose_1.default.Types.ObjectId.isValid(applicationId)) {
        throw new api_error_js_1.ApiError(400, "Invalid application ID");
    }
    const application = await job_application_model_js_1.JobApplication.findById(applicationId).lean();
    if (!application) {
        throw new api_error_js_1.ApiError(404, "Candidate application not found");
    }
    let targetFile = null;
    if (!fileId || fileId === "resume") {
        targetFile =
            application.resumeFile ||
                application.attachments?.find((a) => a.isResume) ||
                application.attachments?.[0];
    }
    else {
        targetFile =
            application.attachments?.find((a) => a.fileId === fileId) ||
                (application.resumeFile?.fileId === fileId ? application.resumeFile : null);
    }
    if (!targetFile) {
        throw new api_error_js_1.ApiError(404, "Requested attachment could not be found");
    }
    const diskPath = (0, recruitment_storage_helper_js_1.resolvePrivateRecruitmentFilePath)(targetFile.relativePath);
    if (!fs_1.default.existsSync(diskPath)) {
        throw new api_error_js_1.ApiError(404, "Stored document file no longer exists on server");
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
    await logRecruitmentAudit(req, useInline ? "RECRUITMENT_RESUME_PREVIEWED" : "RECRUITMENT_RESUME_DOWNLOADED", {
        applicationId: application._id,
        applicationReference: application.applicationReference,
        fileId: targetFile.fileId,
        originalName: targetFile.originalName,
    });
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Content-Type", targetFile.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", `${useInline ? "inline" : "attachment"}; filename="${encodeURIComponent(targetFile.originalName)}"`);
    return res.sendFile(diskPath);
});
// ============================================================================
// PUBLIC CANDIDATE ENDPOINTS (NO AUTH, STRICTLY ISOLATED BY TOKEN)
// ============================================================================
exports.getPublicCareersList = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    const now = new Date();
    const jobs = await career_model_js_1.Career.find({
        status: "active",
        linkActive: true,
        publishedFormVersion: { $gt: 0 },
        $and: [
            { $or: [{ applicationDeadline: null }, { applicationDeadline: { $gte: now } }] },
            { $or: [{ linkExpiresAt: null }, { linkExpiresAt: { $gte: now } }] },
        ],
    })
        .sort({ createdAt: -1 })
        .select("title department location employmentType workArrangement experienceRequirement openingsCount applicationDeadline applicationToken showDescriptionOnPublicForm description")
        .lean();
    const publicJobs = jobs.map((j) => ({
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
        .json(new api_response_js_1.ApiResponse(200, publicJobs, "Open positions retrieved successfully"));
});
exports.getPublicJobFormByToken = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const token = paramStr(req.params.token);
    if (!token || !/^[a-zA-Z0-9_-]{8,140}$/.test(token)) {
        throw new api_error_js_1.ApiError(404, "Invalid job application link.");
    }
    const job = await career_model_js_1.Career.findOne({ applicationToken: token }).lean();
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
    const publishedForm = await application_form_model_js_1.ApplicationForm.findOne({
        jobId: job._id,
        version: job.publishedFormVersion,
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
    const payload = {
        available: true,
        job: {
            title: job.title,
            department: job.department,
            location: job.location,
            employmentType: job.employmentType,
            workArrangement: job.workArrangement,
            experienceRequirement: job.experienceRequirement,
            openingsCount: job.openingsCount,
            applicationDeadline: job.applicationDeadline,
            showDescriptionOnPublicForm: job.showDescriptionOnPublicForm,
            ...(job.showDescriptionOnPublicForm
                ? {
                    description: job.description,
                    responsibilities: job.responsibilities,
                    requiredSkills: job.requiredSkills,
                    qualifications: job.qualifications,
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
        .json(new api_response_js_1.ApiResponse(200, payload, "Public application form loaded"));
});
exports.submitPublicJobApplication = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const token = paramStr(req.params.token);
    if (!token || !/^[a-zA-Z0-9_-]{8,140}$/.test(token)) {
        throw new api_error_js_1.ApiError(404, "Invalid job application link.");
    }
    const job = await career_model_js_1.Career.findOne({ applicationToken: token });
    const availability = checkJobPublicAvailability(job);
    if (!availability.available) {
        throw new api_error_js_1.ApiError(availability.code, availability.message);
    }
    const publishedForm = await application_form_model_js_1.ApplicationForm.findOne({
        jobId: job._id,
        version: job.publishedFormVersion,
        published: true,
    }).lean();
    if (!publishedForm) {
        throw new api_error_js_1.ApiError(403, "This application form is not currently published.");
    }
    // Parse answers payload cleanly
    let rawAnswers = {};
    if (typeof req.body?.answers === "string") {
        try {
            rawAnswers = JSON.parse(req.body.answers);
        }
        catch {
            throw new api_error_js_1.ApiError(400, "Malformed application answers payload.");
        }
    }
    else if (req.body?.answers && typeof req.body.answers === "object") {
        rawAnswers = req.body.answers;
    }
    else if (req.body && typeof req.body === "object") {
        rawAnswers = req.body;
    }
    // Map uploaded files by fieldId (supports fieldname "file_<fieldId>" or "<fieldId>")
    const filesByFieldId = new Map();
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    for (const file of uploadedFiles) {
        const key = file.fieldname.startsWith("file_")
            ? file.fieldname.slice("file_".length)
            : file.fieldname;
        if (!filesByFieldId.has(key)) {
            filesByFieldId.set(key, file);
        }
    }
    const validation = (0, recruitment_validation_js_1.validateCandidateSubmission)(publishedForm.fields, rawAnswers, filesByFieldId);
    if (validation.errors.length > 0) {
        throw new api_error_js_1.ApiError(400, validation.errors[0].message, validation.errors);
    }
    // Duplicate application detection scoped per job position
    const normalizedEmail = validation.candidateInformation.email;
    const normalizedPhone = validation.candidateInformation.phone;
    if (normalizedEmail) {
        const existingByEmail = await job_application_model_js_1.JobApplication.findOne({
            jobId: job._id,
            "candidateInformation.email": normalizedEmail,
        })
            .select("applicationReference")
            .lean();
        if (existingByEmail) {
            throw new api_error_js_1.ApiError(409, `An application with email "${normalizedEmail}" has already been submitted for ${job.title} (Ref: ${existingByEmail.applicationReference}).`);
        }
    }
    else if (normalizedPhone) {
        const existingByPhone = await job_application_model_js_1.JobApplication.findOne({
            jobId: job._id,
            "candidateInformation.phone": normalizedPhone,
        })
            .select("applicationReference")
            .lean();
        if (existingByPhone) {
            throw new api_error_js_1.ApiError(409, `An application with this phone number has already been submitted for ${job.title} (Ref: ${existingByPhone.applicationReference}).`);
        }
    }
    // Persist uploaded files into private non-public storage
    const savedAttachments = [];
    let resumeFile = null;
    const savedPathsForRollback = [];
    try {
        for (const item of validation.validatedFiles) {
            const saved = (0, recruitment_storage_helper_js_1.savePrivateRecruitmentFile)(String(job._id), item.file);
            savedPathsForRollback.push(saved.relativePath);
            const isResume = item.field.type === "resume_upload" || item.field.standardKey === "resume";
            const attachmentRecord = {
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
        const createdApplication = await job_application_model_js_1.JobApplication.create({
            applicationReference,
            jobId: job._id,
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
        await application_status_history_model_js_1.ApplicationStatusHistory.create({
            applicationId: createdApplication._id,
            jobId: job._id,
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
            const safeTitle = job.title.replace(/[<>]/g, "");
            (0, email_service_js_1.sendEmail)({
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
            }).catch(() => { });
        }
        emitDashboardRefresh();
        return res.status(201).json(new api_response_js_1.ApiResponse(201, {
            applicationReference: createdApplication.applicationReference,
            submittedAt: createdApplication.submittedAt,
            jobTitle: job.title,
            department: job.department,
            candidateName: validation.candidateInformation.fullName,
        }, "Your application has been submitted successfully"));
    }
    catch (err) {
        for (const rel of savedPathsForRollback) {
            (0, recruitment_storage_helper_js_1.deletePrivateRecruitmentFile)(rel);
        }
        throw err;
    }
});
