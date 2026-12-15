"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_controller_js_1 = require("../controllers/client.controller.js");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const router = (0, express_1.Router)();
router.use(auth_middleware_js_1.verifyJWT, (0, auth_middleware_js_1.requireRole)("CLIENT"));
router.get("/dashboard", client_controller_js_1.getClientDashboardData);
router.get("/projects", client_controller_js_1.getClientProjects);
router.get("/tasks", client_controller_js_1.getClientTasks);
router.patch("/tasks/:id", client_controller_js_1.updateClientTask);
router.get("/invoices", client_controller_js_1.getClientInvoices);
router.post("/invoices/:id/pay", client_controller_js_1.payClientInvoice);
// Meetings
router.get("/meetings", client_controller_js_1.getClientMeetings);
router.post("/meetings", client_controller_js_1.scheduleClientMeeting);
// Support Desk Tickets
router.get("/tickets", client_controller_js_1.getClientTickets);
router.post("/tickets", client_controller_js_1.createClientTicket);
// Deliverable Approvals & Stage Gates
router.get("/approvals", client_controller_js_1.getClientApprovals);
router.post("/approvals/:id/approve", client_controller_js_1.approveClientDeliverable);
router.post("/approvals/:id/request-changes", client_controller_js_1.requestDeliverableChanges);
// Profile Settings
router.get("/profile", client_controller_js_1.getClientProfile);
router.put("/profile", client_controller_js_1.updateClientProfile);
exports.default = router;
