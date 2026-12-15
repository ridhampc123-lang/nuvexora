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
router.get("/jobs", getAllJobPositions);
router.post("/jobs", validate(createJobPositionSchema), createJobPosition);
router.get("/jobs/:jobId", getJobPositionById);
router.patch("/jobs/:jobId", validate(updateJobPositionSchema), updateJobPosition);
router.patch("/jobs/:jobId/link", validate(updateJobLinkSchema), updateJobLinkConfig);
router.delete("/jobs/:jobId", deleteJobPosition);

// Dynamic Application Form Builder
router.get("/jobs/:jobId/form", getJobFormBuilderData);
router.put("/jobs/:jobId/form", validate(saveApplicationFormSchema), saveJobFormDraft);
router.post("/jobs/:jobId/form/publish", validate(saveApplicationFormSchema), publishJobForm);

// Position-wise Candidate Applications
router.get("/jobs/:jobId/applications", getJobApplications);
router.get("/applications/:applicationId", getApplicationDetails);
router.patch(
  "/applications/:applicationId/status",
  validate(updateApplicationStatusSchema),
  updateApplicationStatus
);
router.post(
  "/applications/:applicationId/notes",
  validate(createApplicationNoteSchema),
  addApplicationNote
);
router.delete("/applications/:applicationId/notes/:noteId", deleteApplicationNote);
router.delete("/applications/:applicationId", deleteApplication);

// Private Resume & Document Download
router.get("/applications/:applicationId/resume", downloadApplicationFile);
router.get("/applications/:applicationId/files/:fileId", downloadApplicationFile);

export default router;
