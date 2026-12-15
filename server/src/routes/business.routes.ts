import { Router } from "express";
import {
  getDealsPipeline,
  createDeal,
  updateDealStatus,
  getEmployees,
  getTickets,
  getFinanceLedger,
  generateAiContent,
} from "../controllers/business.controller.js";
import { verifyJWT, requirePermission } from "../middleware/auth.middleware.js";

const router = Router();

router.use(verifyJWT);

// CRM pipeline
router.get("/crm/deals", requirePermission("leads.view"), getDealsPipeline);
router.post("/crm/deals", requirePermission("leads.edit"), createDeal);
router.patch("/crm/deals/:id", requirePermission("leads.edit"), updateDealStatus);

// Internal HR employee directory
router.get("/hr/employees", requirePermission("employees.view"), getEmployees);

// Support tickets desk overview
router.get("/support/tickets", requirePermission("support.view"), getTickets);

// Corporate finance & gross ledger
router.get("/finance/ledger", requirePermission("invoices.view", "payments.view"), getFinanceLedger);

// AI generator
router.post("/ai/generate", requirePermission("proposals.create", "blog.create"), generateAiContent);

export default router;

