import { Router } from "express";
import { createLead, getLeads, updateLeadStatus, deleteLead } from "../controllers/lead.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { createLeadSchema } from "../validations/lead.validation.js";
import { verifyJWT, requirePermission } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/", validate(createLeadSchema), createLead);
router.get("/", verifyJWT, requirePermission("leads.view"), getLeads);
router.patch("/:id/status", verifyJWT, requirePermission("leads.edit"), updateLeadStatus);
router.delete("/:id", verifyJWT, requirePermission("leads.delete"), deleteLead);

export default router;
