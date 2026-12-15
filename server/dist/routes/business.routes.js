"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const business_controller_js_1 = require("../controllers/business.controller.js");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const router = (0, express_1.Router)();
router.use(auth_middleware_js_1.verifyJWT);
// CRM pipeline
router.get("/crm/deals", (0, auth_middleware_js_1.requirePermission)("leads.view"), business_controller_js_1.getDealsPipeline);
router.post("/crm/deals", (0, auth_middleware_js_1.requirePermission)("leads.edit"), business_controller_js_1.createDeal);
router.patch("/crm/deals/:id", (0, auth_middleware_js_1.requirePermission)("leads.edit"), business_controller_js_1.updateDealStatus);
// Internal HR employee directory
router.get("/hr/employees", (0, auth_middleware_js_1.requirePermission)("employees.view"), business_controller_js_1.getEmployees);
// Support tickets desk overview
router.get("/support/tickets", (0, auth_middleware_js_1.requirePermission)("support.view"), business_controller_js_1.getTickets);
// Corporate finance & gross ledger
router.get("/finance/ledger", (0, auth_middleware_js_1.requirePermission)("invoices.view", "payments.view"), business_controller_js_1.getFinanceLedger);
// AI generator
router.post("/ai/generate", (0, auth_middleware_js_1.requirePermission)("proposals.create", "blog.create"), business_controller_js_1.generateAiContent);
exports.default = router;
