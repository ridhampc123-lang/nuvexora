"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const business_controller_js_1 = require("../controllers/business.controller.js");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const router = (0, express_1.Router)();
router.use(auth_middleware_js_1.verifyJWT);
// CRM pipeline restricted to Admin, Sales, and Leadership
router.get("/crm/deals", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN", "SALES", "MANAGER"), business_controller_js_1.getDealsPipeline);
router.post("/crm/deals", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN", "SALES", "MANAGER"), business_controller_js_1.createDeal);
router.patch("/crm/deals/:id", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN", "SALES", "MANAGER"), business_controller_js_1.updateDealStatus);
// Internal HR employee directory restricted to Admin, HR, and Leadership
router.get("/hr/employees", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN", "HR", "MANAGER"), business_controller_js_1.getEmployees);
// Support tickets desk overview
router.get("/support/tickets", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN", "MANAGER"), business_controller_js_1.getTickets);
// Corporate finance & gross ledger strictly restricted to Finance & System Admins
router.get("/finance/ledger", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN", "FINANCE"), business_controller_js_1.getFinanceLedger);
// AI generator restricted to privileged staff
router.post("/ai/generate", (0, auth_middleware_js_1.requireRole)("SUPER_ADMIN", "ADMIN", "MANAGER", "SALES"), business_controller_js_1.generateAiContent);
exports.default = router;
