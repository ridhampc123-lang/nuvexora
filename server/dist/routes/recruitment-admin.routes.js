"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const recruitment_controller_js_1 = require("../controllers/recruitment.controller.js");
const validate_middleware_js_1 = require("../middleware/validate.middleware.js");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const recruitment_validation_js_1 = require("../validations/recruitment.validation.js");
const router = (0, express_1.Router)();
// Job Positions CRUD & Link Controls
router.get("/jobs", (0, auth_middleware_js_1.requirePermission)("recruitment.view"), recruitment_controller_js_1.getAllJobPositions);
router.post("/jobs", (0, auth_middleware_js_1.requirePermission)("recruitment.create"), (0, validate_middleware_js_1.validate)(recruitment_validation_js_1.createJobPositionSchema), recruitment_controller_js_1.createJobPosition);
router.get("/jobs/:jobId", (0, auth_middleware_js_1.requirePermission)("recruitment.view"), recruitment_controller_js_1.getJobPositionById);
router.patch("/jobs/:jobId", (0, auth_middleware_js_1.requirePermission)("recruitment.edit"), (0, validate_middleware_js_1.validate)(recruitment_validation_js_1.updateJobPositionSchema), recruitment_controller_js_1.updateJobPosition);
router.patch("/jobs/:jobId/link", (0, auth_middleware_js_1.requirePermission)("recruitment.manage_links", "recruitment.edit"), (0, validate_middleware_js_1.validate)(recruitment_validation_js_1.updateJobLinkSchema), recruitment_controller_js_1.updateJobLinkConfig);
router.delete("/jobs/:jobId", (0, auth_middleware_js_1.requirePermission)("recruitment.delete"), recruitment_controller_js_1.deleteJobPosition);
// Dynamic Application Form Builder
router.get("/jobs/:jobId/form", (0, auth_middleware_js_1.requirePermission)("recruitment.manage_forms", "recruitment.view"), recruitment_controller_js_1.getJobFormBuilderData);
router.put("/jobs/:jobId/form", (0, auth_middleware_js_1.requirePermission)("recruitment.manage_forms"), (0, validate_middleware_js_1.validate)(recruitment_validation_js_1.saveApplicationFormSchema), recruitment_controller_js_1.saveJobFormDraft);
router.post("/jobs/:jobId/form/publish", (0, auth_middleware_js_1.requirePermission)("recruitment.manage_forms"), (0, validate_middleware_js_1.validate)(recruitment_validation_js_1.saveApplicationFormSchema), recruitment_controller_js_1.publishJobForm);
// Position-wise Candidate Applications
router.get("/jobs/:jobId/applications", (0, auth_middleware_js_1.requirePermission)("recruitment.manage_applications", "recruitment.view"), recruitment_controller_js_1.getJobApplications);
router.get("/applications/:applicationId", (0, auth_middleware_js_1.requirePermission)("recruitment.manage_applications", "recruitment.view"), recruitment_controller_js_1.getApplicationDetails);
router.patch("/applications/:applicationId/status", (0, auth_middleware_js_1.requirePermission)("recruitment.change_candidate_status"), (0, validate_middleware_js_1.validate)(recruitment_validation_js_1.updateApplicationStatusSchema), recruitment_controller_js_1.updateApplicationStatus);
router.post("/applications/:applicationId/notes", (0, auth_middleware_js_1.requirePermission)("recruitment.change_candidate_status", "recruitment.manage_applications"), (0, validate_middleware_js_1.validate)(recruitment_validation_js_1.createApplicationNoteSchema), recruitment_controller_js_1.addApplicationNote);
router.delete("/applications/:applicationId/notes/:noteId", (0, auth_middleware_js_1.requirePermission)("recruitment.change_candidate_status", "recruitment.manage_applications"), recruitment_controller_js_1.deleteApplicationNote);
router.delete("/applications/:applicationId", (0, auth_middleware_js_1.requirePermission)("recruitment.delete"), recruitment_controller_js_1.deleteApplication);
// Private Resume & Document Download
router.get("/applications/:applicationId/resume", (0, auth_middleware_js_1.requirePermission)("recruitment.download_resumes"), recruitment_controller_js_1.downloadApplicationFile);
router.get("/applications/:applicationId/files/:fileId", (0, auth_middleware_js_1.requirePermission)("recruitment.download_resumes"), recruitment_controller_js_1.downloadApplicationFile);
exports.default = router;
