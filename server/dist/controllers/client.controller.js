"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateClientProfile = exports.getClientProfile = exports.requestDeliverableChanges = exports.approveClientDeliverable = exports.getClientApprovals = exports.createClientTicket = exports.getClientTickets = exports.scheduleClientMeeting = exports.getClientMeetings = exports.payClientInvoice = exports.getClientInvoices = exports.updateClientTask = exports.getClientTasks = exports.getClientProjects = exports.getClientDashboardData = exports.getClientIds = exports.findClientOrHeal = void 0;
const async_handler_js_1 = require("../utils/async-handler.js");
const api_response_js_1 = require("../utils/api-response.js");
const api_error_js_1 = require("../utils/api-error.js");
const project_model_js_1 = require("../models/project.model.js");
const invoice_model_js_1 = require("../models/invoice.model.js");
const task_model_js_1 = require("../models/task.model.js");
const client_model_js_1 = require("../models/client.model.js");
const index_js_1 = require("../socket/index.js");
const findClientOrHeal = async (userId, email) => {
    let client = await client_model_js_1.ClientAccount.findOne({ userId });
    if (!client && email) {
        client = await client_model_js_1.ClientAccount.findOne({ email: email.toLowerCase() });
        if (client) {
            client.userId = userId;
            if (!client.name)
                client.name = client.ownerName;
            if (!client.company)
                client.company = client.companyName;
            await client.save();
        }
    }
    return client;
};
exports.findClientOrHeal = findClientOrHeal;
const getClientIds = (client, userId) => {
    const ids = [];
    if (client?._id)
        ids.push(client._id);
    if (client?.userId)
        ids.push(client.userId);
    if (userId)
        ids.push(userId);
    return ids;
};
exports.getClientIds = getClientIds;
exports.getClientDashboardData = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId);
    const [projects, invoices] = await Promise.all([
        project_model_js_1.Project.find({ clientId: { $in: clientIds } }).sort({ createdAt: -1 }),
        invoice_model_js_1.Invoice.find({ clientId: { $in: clientIds } }).sort({ createdAt: -1 }),
    ]);
    const projectIds = projects.map(p => p._id);
    const tasks = await task_model_js_1.Task.find({ projectId: { $in: projectIds } }).sort({ createdAt: -1 });
    // Calculate stats
    const activeProjectsCount = projects.filter(p => p.status !== "completed").length;
    const pendingTasksCount = tasks.filter(t => t.status !== "completed").length;
    const outstandingInvoices = invoices.filter(i => i.status !== "paid");
    const outstandingInvoicesTotal = outstandingInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
    const primaryProject = projects[0]?.title || "No Active Project";
    const deliveryProgress = projects[0]?.progressPercentage || 0;
    return res.status(200).json(new api_response_js_1.ApiResponse(200, {
        clientName: client?.ownerName || client?.name || req.user?.email || "Client",
        companyName: client?.companyName || client?.company || "Organization",
        primaryProject,
        deliveryProgress,
        projects,
        invoices,
        tasks,
        activeProjectsCount,
        pendingTasksCount,
        outstandingInvoicesTotal: `₹${outstandingInvoicesTotal.toLocaleString("en-IN")}`,
        contractValue: client?.contractValue || 0,
        slaUptimeTarget: client?.slaUptimeTarget || "99.9%",
        notes: client?.notes || "",
    }, "Client dashboard overview retrieved successfully"));
});
exports.getClientProjects = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId);
    const projects = await project_model_js_1.Project.find({ clientId: { $in: clientIds } }).sort({ createdAt: -1 });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, projects, "Client projects retrieved successfully"));
});
exports.getClientTasks = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId);
    const projects = await project_model_js_1.Project.find({ clientId: { $in: clientIds } });
    const projectIds = projects.map(p => p._id);
    const tasks = await task_model_js_1.Task.find({ projectId: { $in: projectIds } }).sort({ createdAt: -1 });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, tasks, "Client tasks retrieved successfully"));
});
exports.updateClientTask = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId);
    const projects = await project_model_js_1.Project.find({ clientId: { $in: clientIds } });
    const projectIds = projects.map(p => p._id.toString());
    const taskToUpdate = await task_model_js_1.Task.findById(id);
    if (!taskToUpdate)
        return res.status(404).json(new api_response_js_1.ApiResponse(404, null, "Task not found"));
    if (!projectIds.includes(taskToUpdate.projectId.toString())) {
        return res.status(403).json(new api_response_js_1.ApiResponse(403, null, "Unauthorized to update this task"));
    }
    const task = await task_model_js_1.Task.findByIdAndUpdate(id, { status }, { new: true });
    try {
        (0, index_js_1.getIO)().to("admin_room").to(`user_${userId}`).emit("dashboard_update");
    }
    catch { }
    return res.status(200).json(new api_response_js_1.ApiResponse(200, task, "Task updated successfully"));
});
exports.getClientInvoices = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId);
    const invoices = await invoice_model_js_1.Invoice.find({ clientId: { $in: clientIds } }).sort({ createdAt: -1 });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, invoices, "Client invoices retrieved successfully"));
});
exports.payClientInvoice = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId).map(cid => cid.toString());
    const invoiceToPay = await invoice_model_js_1.Invoice.findById(id);
    if (!invoiceToPay)
        return res.status(404).json(new api_response_js_1.ApiResponse(404, null, "Invoice not found"));
    if (!clientIds.includes(invoiceToPay.clientId.toString())) {
        return res.status(403).json(new api_response_js_1.ApiResponse(403, null, "Unauthorized to pay this invoice"));
    }
    const invoice = await invoice_model_js_1.Invoice.findByIdAndUpdate(id, { status: "paid" }, { new: true });
    try {
        (0, index_js_1.getIO)().to("admin_room").to(`user_${userId}`).emit("dashboard_update");
    }
    catch { }
    return res.status(200).json(new api_response_js_1.ApiResponse(200, invoice, "Invoice paid successfully"));
});
// --- CLIENT MEETINGS ---
exports.getClientMeetings = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { Meeting } = await import("../models/meeting.model.js");
    const userId = req.user?.userId;
    const userEmail = req.user?.email?.toLowerCase();
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const meetings = await Meeting.find({
        $or: [
            { organizerEmail: userEmail },
            { companyName: client?.companyName || client?.company },
        ],
    }).sort({ meetingDate: -1 });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, meetings, "Client meetings retrieved successfully"));
});
exports.scheduleClientMeeting = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { Meeting } = await import("../models/meeting.model.js");
    const { title, type, meetingDate, timeSlot, topic } = req.body;
    if (!title || !meetingDate) {
        throw new api_error_js_1.ApiError(400, "Title and meeting date are required");
    }
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const meeting = await Meeting.create({
        title,
        organizerName: client?.ownerName || client?.name || req.user?.name || "Client",
        organizerEmail: req.user?.email?.toLowerCase(),
        companyName: client?.companyName || client?.company || "Organization",
        meetingDate: new Date(meetingDate),
        timeSlot: timeSlot || "10:00 AM EST",
        topic: topic || type || "Strategy Consultation",
        status: "scheduled",
        meetingLink: "",
    });
    try {
        (0, index_js_1.getIO)().to("admin_room").emit("dashboard_update");
        (0, index_js_1.getIO)().to("admin_room").emit("new_meeting_scheduled", meeting);
    }
    catch { }
    return res.status(201).json(new api_response_js_1.ApiResponse(201, meeting, "Meeting scheduled successfully"));
});
// --- CLIENT SUPPORT TICKETS ---
exports.getClientTickets = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { Ticket } = await import("../models/ticket.model.js");
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId);
    const tickets = await Ticket.find({ clientId: { $in: clientIds } }).sort({ createdAt: -1 });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, tickets, "Client tickets retrieved successfully"));
});
exports.createClientTicket = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { Ticket } = await import("../models/ticket.model.js");
    const { subject, category, priority, description } = req.body;
    if (!subject || !description) {
        throw new api_error_js_1.ApiError(400, "Subject and description are required");
    }
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    if (!client) {
        throw new api_error_js_1.ApiError(404, "Client account profile not found");
    }
    const ticketNumber = `TICK-${Date.now().toString().slice(-6)}`;
    const ticket = await Ticket.create({
        ticketNumber,
        clientId: client._id,
        subject,
        category: (category || "technical").toLowerCase(),
        priority: (priority || "medium").toLowerCase(),
        description,
        status: "open",
    });
    try {
        (0, index_js_1.getIO)().to("admin_room").emit("dashboard_update");
        (0, index_js_1.getIO)().to("admin_room").emit("new_ticket_created", ticket);
    }
    catch { }
    return res.status(201).json(new api_response_js_1.ApiResponse(201, ticket, "Support ticket submitted successfully"));
});
// --- CLIENT APPROVALS / STAGE GATES ---
exports.getClientApprovals = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { Contract } = await import("../models/contract.model.js");
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId);
    const [contracts, projects] = await Promise.all([
        Contract.find({ clientId: { $in: clientIds } }).sort({ createdAt: -1 }),
        project_model_js_1.Project.find({ clientId: { $in: clientIds } }),
    ]);
    const approvals = [];
    // 1. Add contracts requiring client signature / approval
    contracts.forEach((c) => {
        approvals.push({
            id: c._id.toString(),
            type: "Contract",
            title: c.title,
            description: c.content ? c.content.slice(0, 180) + "..." : "Master Services or Project Contract",
            status: c.status,
            value: c.value,
            date: c.createdAt,
            expiryDate: c.expiryDate,
        });
    });
    // 2. Add project milestones requiring review
    projects.forEach((p) => {
        (p.milestones || []).forEach((m) => {
            approvals.push({
                id: m._id ? m._id.toString() : `${p._id}-${m.title}`,
                projectId: p._id.toString(),
                type: "Milestone Deliverable",
                title: `${p.title}: ${m.title}`,
                description: `Deliverable sign-off for ${p.title} milestone.`,
                status: m.status,
                date: m.dueDate,
            });
        });
    });
    return res.status(200).json(new api_response_js_1.ApiResponse(200, approvals, "Approvals and stage gates retrieved successfully"));
});
exports.approveClientDeliverable = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const { Contract } = await import("../models/contract.model.js");
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId).map(cid => cid.toString());
    // Check if it's a contract
    const contract = await Contract.findById(id);
    if (contract) {
        if (!clientIds.includes(contract.clientId.toString())) {
            throw new api_error_js_1.ApiError(403, "Unauthorized to approve this contract");
        }
        contract.status = "signed";
        contract.signedDate = new Date();
        await contract.save();
        try {
            (0, index_js_1.getIO)().to("admin_room").to(`user_${userId}`).emit("dashboard_update");
        }
        catch { }
        return res.status(200).json(new api_response_js_1.ApiResponse(200, contract, "Contract signed and approved successfully"));
    }
    // Check if it's a milestone in one of the client's projects
    const project = await project_model_js_1.Project.findOne({
        clientId: { $in: clientIds },
        "milestones._id": id,
    });
    if (project) {
        const milestone = project.milestones.find((m) => m._id.toString() === id);
        if (milestone) {
            milestone.status = "completed";
            await project.save();
            try {
                (0, index_js_1.getIO)().to("admin_room").to(`user_${userId}`).emit("dashboard_update");
            }
            catch { }
            return res.status(200).json(new api_response_js_1.ApiResponse(200, milestone, "Milestone deliverable approved successfully"));
        }
    }
    return res.status(404).json(new api_response_js_1.ApiResponse(404, null, "Approval record not found"));
});
exports.requestDeliverableChanges = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const { comment, severity } = req.body;
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    const clientIds = (0, exports.getClientIds)(client, userId).map(cid => cid.toString());
    // Record change request as a priority ticket or update deliverable
    const { Ticket } = await import("../models/ticket.model.js");
    if (!client) {
        throw new api_error_js_1.ApiError(404, "Client account not found");
    }
    const changeTicket = await Ticket.create({
        ticketNumber: `CR-${Date.now().toString().slice(-6)}`,
        clientId: client._id,
        subject: `Change Request for Deliverable [${id.slice(-6)}]`,
        category: "technical",
        priority: severity === "major" ? "urgent" : "medium",
        description: comment || "Client requested changes to deliverable.",
        status: "open",
    });
    try {
        (0, index_js_1.getIO)().to("admin_room").emit("dashboard_update");
        (0, index_js_1.getIO)().to("admin_room").emit("deliverable_changes_requested", { id, comment, severity, ticket: changeTicket });
    }
    catch { }
    return res.status(200).json(new api_response_js_1.ApiResponse(200, changeTicket, "Change request submitted to engineering team"));
});
// --- CLIENT ACCOUNT PROFILE / SETTINGS ---
exports.getClientProfile = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const userId = req.user?.userId;
    const client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    return res.status(200).json(new api_response_js_1.ApiResponse(200, client, "Client profile retrieved successfully"));
});
exports.updateClientProfile = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const userId = req.user?.userId;
    const { companyName, ownerName, phone, industry } = req.body;
    let client = await (0, exports.findClientOrHeal)(userId, req.user?.email);
    if (!client) {
        throw new api_error_js_1.ApiError(404, "Client profile not found");
    }
    if (companyName)
        client.companyName = companyName;
    if (ownerName)
        client.ownerName = ownerName;
    if (phone)
        client.phone = phone;
    if (industry)
        client.industry = industry;
    await client.save();
    // Also update user display name if provided
    if (ownerName && userId) {
        const { User } = await import("../models/user.model.js");
        await User.findByIdAndUpdate(userId, { name: ownerName });
    }
    return res.status(200).json(new api_response_js_1.ApiResponse(200, client, "Client profile updated successfully"));
});
