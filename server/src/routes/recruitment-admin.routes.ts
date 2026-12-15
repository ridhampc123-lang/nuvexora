import { Router } from "express";
import {
  getAllJobPositions,
  createJobPosition,
  getJobPositionById,
  updateJobPosition,
  updateJobLinkConfig,
  deleteJobPosition,
  getJobFormBuilderData,
  saveJobFormDraft,
  publishJobForm,
  getJobApplications,
  getApplicationDetails,
  updateApplicationStatus,
  addApplicationNote,
  deleteApplicationNote,
  deleteApplication,
  downloadApplicationFile,
} from "../controllers/recruitment.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { requirePermission } from "../middleware/auth.middleware.js";
import {
  createJobPositionSchema,
  updateJobPositionSchema,
  updateJobLinkSchema,
  saveApplicationFormSchema,
  updateApplicationStatusSchema,
  createApplicationNoteSchema,
} from "../validations/recruitment.validation.js";

const router = Router();

// Job Positions CRUD & Link Controls
router.get("/jobs", requirePermission("recruitment.view"), getAllJobPositions);
router.post("/jobs", requirePermission("recruitment.create"), validate(createJobPositionSchema), createJobPosition);
router.get("/jobs/:jobId", requirePermission("recruitment.view"), getJobPositionById);
router.patch("/jobs/:jobId", requirePermission("recruitment.edit"), validate(updateJobPositionSchema), updateJobPosition);
router.patch(
  "/jobs/:jobId/link",
  requirePermission("recruitment.manage_links", "recruitment.edit"),
  validate(updateJobLinkSchema),
  updateJobLinkConfig
);
router.delete("/jobs/:jobId", requirePermission("recruitment.delete"), deleteJobPosition);

// Dynamic Application Form Builder
router.get(
  "/jobs/:jobId/form",
  requirePermission("recruitment.manage_forms", "recruitment.view"),
  getJobFormBuilderData
);
router.put(
  "/jobs/:jobId/form",
  requirePermission("recruitment.manage_forms"),
  validate(saveApplicationFormSchema),
  saveJobFormDraft
);
router.post(
  "/jobs/:jobId/form/publish",
  requirePermission("recruitment.manage_forms"),
  validate(saveApplicationFormSchema),
  publishJobForm
);

// Position-wise Candidate Applications
router.get(
  "/jobs/:jobId/applications",
  requirePermission("recruitment.manage_applications", "recruitment.view"),
  getJobApplications
);
router.get(
  "/applications/:applicationId",
  requirePermission("recruitment.manage_applications", "recruitment.view"),
  getApplicationDetails
);
router.patch(
  "/applications/:applicationId/status",
  requirePermission("recruitment.change_candidate_status"),
  validate(updateApplicationStatusSchema),
  updateApplicationStatus
);
router.post(
  "/applications/:applicationId/notes",
  requirePermission("recruitment.change_candidate_status", "recruitment.manage_applications"),
  validate(createApplicationNoteSchema),
  addApplicationNote
);
router.delete(
  "/applications/:applicationId/notes/:noteId",
  requirePermission("recruitment.change_candidate_status", "recruitment.manage_applications"),
  deleteApplicationNote
);
router.delete(
  "/applications/:applicationId",
  requirePermission("recruitment.delete"),
  deleteApplication
);

// Private Resume & Document Download
router.get(
  "/applications/:applicationId/resume",
  requirePermission("recruitment.download_resumes"),
  downloadApplicationFile
);
router.get(
  "/applications/:applicationId/files/:fileId",
  requirePermission("recruitment.download_resumes"),
  downloadApplicationFile
);

export default router;
