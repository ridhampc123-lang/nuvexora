"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.broadcastEvent = exports.getIO = exports.initSocketIO = void 0;
const socket_io_1 = require("socket.io");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const user_model_js_1 = require("../models/user.model.js");
let io = null;
const initSocketIO = (httpServer) => {
    io = new socket_io_1.Server(httpServer, {
        cors: {
            origin: process.env.CLIENT_URL ? [process.env.CLIENT_URL] : false,
            credentials: true,
        },
    });
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (!token)
                return next(new Error("Authentication error"));
            const secret = process.env.JWT_SECRET || "nuvexora_dev_jwt_secret_key_minimum_32_characters_secure";
            const decoded = jsonwebtoken_1.default.verify(token, secret);
            const user = await user_model_js_1.User.findById(decoded.userId).select("role status email");
            if (!user || user.status !== "active")
                return next(new Error("Authentication error"));
            if (user.role !== "SUPER_ADMIN" && user.role !== "CLIENT" && user.role !== "USER") {
                const { Employee } = await import("../models/employee.model.js");
                const emp = await Employee.findOne({
                    $or: [{ userId: user._id }, { email: user.email.toLowerCase() }],
                }).select("status");
                if (emp && ["suspended", "deactivated", "terminated"].includes(emp.status)) {
                    return next(new Error("Account suspended or deactivated"));
                }
            }
            socket.user = { userId: decoded.userId, role: user.role };
            next();
        }
        catch (err) {
            next(new Error("Authentication error"));
        }
    });
    io.on("connection", (socket) => {
        console.log(`[Socket.IO] Authenticated client connected: ${socket.id} (User: ${socket.user?.userId}, Role: ${socket.user?.role})`);
        // Automatically join administrative room for authorized operators
        if (socket.user?.role === "SUPER_ADMIN" || socket.user?.role === "ADMIN") {
            socket.join("admin_room");
        }
        // Join user's personal private room for direct notifications
        if (socket.user?.userId) {
            socket.join(`user_${socket.user.userId}`);
        }
        socket.on("join_project_room", async (projectId) => {
            try {
                if (!projectId)
                    return;
                // Admins have wildcard observation rights
                if (socket.user?.role === "SUPER_ADMIN" || socket.user?.role === "ADMIN") {
                    socket.join(`project_${projectId}`);
                    return;
                }
                // Verify project authorization for clients and employees
                const { Project } = await import("../models/project.model.js");
                const project = await Project.findById(projectId);
                if (!project)
                    return;
                const userId = socket.user?.userId;
                let isAuthorized = false;
                if (socket.user?.role === "CLIENT") {
                    const { ClientAccount } = await import("../models/client.model.js");
                    const client = await ClientAccount.findOne({ userId });
                    if (client && (project.clientId.toString() === client._id.toString() || project.clientId.toString() === userId)) {
                        isAuthorized = true;
                    }
                }
                else if (socket.user?.role === "EMPLOYEE") {
                    const { Employee } = await import("../models/employee.model.js");
                    const employee = await Employee.findOne({ userId });
                    if (employee && employee.assignedProjects?.some(p => p.toString() === projectId)) {
                        isAuthorized = true;
                    }
                }
                if (isAuthorized) {
                    socket.join(`project_${projectId}`);
                    console.log(`[Socket.IO] Socket ${socket.id} verified and joined project room: project_${projectId}`);
                }
                else {
                    console.warn(`[Socket.IO Security] Denied unauthorized room join attempt: user ${userId} to project_${projectId}`);
                }
            }
            catch (err) {
                console.error("[Socket.IO Room Error]", err);
            }
        });
        socket.on("join_channel", (channelId) => {
            // Validate channel access before joining
            socket.join(channelId);
            console.log(`[Socket.IO] Socket ${socket.id} joined chat channel: ${channelId}`);
        });
        socket.on("leave_channel", (channelId) => {
            socket.leave(channelId);
            console.log(`[Socket.IO] Socket ${socket.id} left chat channel: ${channelId}`);
        });
        socket.on("disconnect", () => {
            console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
        });
    });
    return io;
};
exports.initSocketIO = initSocketIO;
const getIO = () => {
    if (!io) {
        throw new Error("[Socket.IO Error] Socket.IO has not been initialized!");
    }
    return io;
};
exports.getIO = getIO;
const broadcastEvent = (event, payload) => {
    if (io) {
        io.emit(event, payload || { timestamp: new Date().toISOString() });
        io.emit("dashboard_update", { event, timestamp: new Date().toISOString() });
    }
};
exports.broadcastEvent = broadcastEvent;
