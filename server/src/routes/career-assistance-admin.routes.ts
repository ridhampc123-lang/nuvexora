import { Router } from "express";
import {
  addCareerAssistanceInternalNote,
  addCareerAssistanceResource,
  addCareerAssistanceSession,
  assignCareerAssistanceEmployee,
  contactCareerAssistanceCandidate,
  deleteCareerAssistanceRegistration,
  downloadCareerAssistanceResume,
  getCareerAssistanceAdminFormConfig,
  getCareerAssistanceCandidateProfile,
  getCareerAssistanceDashboard,
  getCareerAssistanceReports,
  initiateCareerAssistanceRefund,
  listCareerAssistancePayments,
  listCareerAssistanceRegistrations,
  resetCareerAssistanceAdminFormConfig,
  updateCareerAssistanceAdminFormConfig,
  updateCareerAssistanceGuidance,
  updateCareerAssistanceWorkflowStatus,
  updateUnpaidLeadFollowUpStatus,
} from "../controllers/career-assistance-admin.controller.js";
import { requirePermission } from "../middleware/auth.middleware.js";

const router = Router();

router.get(
  "/dashboard",
  requirePermission("career_assistance.view"),
  getCareerAssistanceDashboard
);

router.get(
  "/registrations",
  requirePermission("career_assistance.view", "career_assistance.view_candidates"),
  listCareerAssistanceRegistrations
);

router.get(
  "/registrations/:id",
  requirePermission("career_assistance.view_candidates", "career_assistance.view"),
  getCareerAssistanceCandidateProfile
);

router.get(
  "/registrations/:id/resume",
  requirePermission("career_assistance.view_candidates", "career_assistance.view"),
  downloadCareerAssistanceResume
);

router.patch(
  "/registrations/:id/assign",
  requirePermission("career_assistance.assign"),
  assignCareerAssistanceEmployee
);

router.patch(
  "/registrations/:id/status",
  requirePermission("career_assistance.edit", "career_assistance.guidance.manage"),
  updateCareerAssistanceWorkflowStatus
);

router.patch(
  "/registrations/:id/lead-status",
  requirePermission("career_assistance.contact", "career_assistance.edit"),
  updateUnpaidLeadFollowUpStatus
);

router.post(
  "/registrations/:id/notes",
  requirePermission("career_assistance.edit", "career_assistance.guidance.manage"),
  addCareerAssistanceInternalNote
);

router.post(
  "/registrations/:id/contact",
  requirePermission("career_assistance.contact"),
  contactCareerAssistanceCandidate
);

router.put(
  "/registrations/:id/guidance",
  requirePermission("career_assistance.assessment", "career_assistance.guidance.manage"),
  updateCareerAssistanceGuidance
);

router.post(
  "/registrations/:id/resources",
  requirePermission("career_assistance.guidance.manage"),
  addCareerAssistanceResource
);

router.post(
  "/registrations/:id/sessions",
  requirePermission("career_assistance.guidance.manage"),
  addCareerAssistanceSession
);

router.get(
  "/payments",
  requirePermission("career_assistance.payment.view"),
  listCareerAssistancePayments
);

router.post(
  "/payments/:paymentId/refund",
  requirePermission("career_assistance.payment.view"),
  initiateCareerAssistanceRefund
);

router.get(
  "/reports",
  requirePermission("career_assistance.view", "career_assistance.export"),
  getCareerAssistanceReports
);

router.delete(
  "/registrations/:id",
  requirePermission("career_assistance.delete"),
  deleteCareerAssistanceRegistration
);

router.get(
  "/form-config",
  requirePermission("career_assistance.view"),
  getCareerAssistanceAdminFormConfig
);

router.put(
  "/form-config",
  requirePermission("career_assistance.edit", "career_assistance.create"),
  updateCareerAssistanceAdminFormConfig
);

router.post(
  "/form-config/reset",
  requirePermission("career_assistance.edit"),
  resetCareerAssistanceAdminFormConfig
);

export default router;
