"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.broadcastEvent = exports.getIO = exports.initSocketIO = void 0;
exports.authorizeProjectRoom = authorizeProjectRoom;
exports.authorizeChannelAccess = authorizeChannelAccess;
const socket_io_1 = require("socket.io");
const mongoose_1 = __importDefault(require("mongoose"));
const user_model_js_1 = require("../models/user.model.js");
const jwt_helper_js_1 = require("../helpers/jwt.helper.js");
const permission_service_js_1 = require("../services/permission.service.js");
const security_config_js_1 = require("../config/security.config.js");
let io = null;
const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN"]);
const INTERNAL_STAFF_ROLES = new Set([
    "SUPER_ADMIN",
    "ADMIN",
    "MANAGER",
    "DEVELOPER",
    "DESIGNER",
    "QA_ENGINEER",
    "HR",
    "SALES",
    "MARKETING",
    "FINANCE",
    "EMPLOYEE",
    "MENTOR",
]);
const RESERVED_ROOM_PREFIXES = [
    "admin_room",
    "staff_room",
    "user_",
    "project_",
    "client_",
    "student_",
    "employee_",
];
function parseCookieHeader(cookieHeader, name) {
    if (!cookieHeader)
        return null;
    const parts = cookieHeader.split(";");
    for (const part of parts) {
        const [rawKey, ...rest] = part.trim().split("=");
        if (rawKey === name) {
            return decodeURIComponent(rest.join("="));
        }
    }
    return null;
}
function extractSocketToken(socket) {
    const authToken = socket.handshake.auth?.token;
    if (typeof authToken === "string" && authToken.trim()) {
        return authToken.trim();
    }
    const authHeader = socket.handshake.headers?.authorization;
    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
        return authHeader.slice(7).trim();
    }
    const cookieToken = parseCookieHeader(socket.handshake.headers?.cookie, "accessToken");
    if (cookieToken) {
        return cookieToken;
    }
    return null;
}
/**
 * Authorizes whether a verified user may join a project_<id> room.
 * Denies by default if membership cannot be established.
 */
async function authorizeProjectRoom(user, projectId) {
    if (!user || !projectId || !mongoose_1.default.Types.ObjectId.isValid(projectId)) {
        return false;
    }
    if (ADMIN_ROLES.has(user.role)) {
        return true;
    }
    const { Project } = await import("../models/project.model.js");
    const project = await Project.findById(projectId).select("clientId").lean();
    if (!project) {
        return false;
    }
    if (user.role === "CLIENT") {
        const { ClientAccount } = await import("../models/client.model.js");
        const client = await ClientAccount.findOne({ userId: user.userId }).select("_id").lean();
        if (client &&
            (project.clientId?.toString() === client._id.toString() ||
                project.clientId?.toString() === user.userId)) {
            return true;
        }
        return false;
    }
    if (INTERNAL_STAFF_ROLES.has(user.role)) {
        const { Employee } = await import("../models/employee.model.js");
        const employee = await Employee.findOne({ userId: user.userId })
            .select("assignedProjects status")
            .lean();
        if (employee &&
            !["suspended", "deactivated", "terminated"].includes(employee.status) &&
            employee.assignedProjects?.some((p) => p.toString() === projectId)) {
            return true;
        }
    }
    return false;
}
/**
 * Authorizes whether a verified user may join or access a chat channel.
 * Denies by default if ownership/membership cannot be established.
 */
async function authorizeChannelAccess(user, channelId) {
    if (!user || typeof channelId !== "string") {
        return false;
    }
    const trimmed = channelId.trim();
    if (!trimmed || !/^[a-zA-Z0-9_-]{1,120}$/.test(trimmed)) {
        return false;
    }
    // Never allow joining reserved internal system/room namespaces via join_channel
    if (RESERVED_ROOM_PREFIXES.some((prefix) => trimmed === prefix || trimmed.startsWith(prefix))) {
        return false;
    }
    // Students and unprivileged public users cannot access internal/client chat channels
    if (user.role === "STUDENT" || user.role === "USER") {
        return false;
    }
    if (trimmed === "general") {
        return ADMIN_ROLES.has(user.role) || INTERNAL_STAFF_ROLES.has(user.role);
    }
    if (trimmed.startsWith("chat-emp-")) {
        const empId = trimmed.slice("chat-emp-".length);
        if (!mongoose_1.default.Types.ObjectId.isValid(empId)) {
            return false;
        }
        if (ADMIN_ROLES.has(user.role) || INTERNAL_STAFF_ROLES.has(user.role)) {
            return true;
        }
        if (user.role === "CLIENT") {
            const { Employee } = await import("../models/employee.model.js");
            const emp = await Employee.findById(empId).select("status").lean();
            return Boolean(emp && emp.status === "active");
        }
        return false;
    }
    if (trimmed.startsWith("chat-usr-")) {
        const targetUserId = trimmed.slice("chat-usr-".length);
        if (!mongoose_1.default.Types.ObjectId.isValid(targetUserId)) {
            return false;
        }
        if (ADMIN_ROLES.has(user.role)) {
            return true;
        }
        const targetUser = await user_model_js_1.User.findById(targetUserId).select("role status").lean();
        if (!targetUser || targetUser.status !== "active") {
            return false;
        }
        if (INTERNAL_STAFF_ROLES.has(user.role)) {
            // Staff can access their own user channel or non-client staff channels
            return targetUserId === user.userId || targetUser.role !== "CLIENT";
        }
        if (user.role === "CLIENT") {
            // Clients can only message non-client staff/admins, never another client's private channel
            return targetUser.role !== "CLIENT" && targetUser.role !== "STUDENT" && targetUser.role !== "USER";
        }
        return false;
    }
    if (trimmed.startsWith("chat-client-")) {
        const targetClientId = trimmed.slice("chat-client-".length);
        if (!mongoose_1.default.Types.ObjectId.isValid(targetClientId)) {
            return false;
        }
        if (ADMIN_ROLES.has(user.role) || INTERNAL_STAFF_ROLES.has(user.role)) {
            return true;
        }
        if (user.role === "CLIENT") {
            const { ClientAccount } = await import("../models/client.model.js");
            const client = await ClientAccount.findOne({ userId: user.userId }).select("_id").lean();
            return Boolean(targetClientId === user.userId ||
                (client && client._id.toString() === targetClientId));
        }
        return false;
    }
    // Deny any unrecognized channel by default
    return false;
}
const initSocketIO = (httpServer) => {
    const allowedOrigins = (0, security_config_js_1.getAllowedOrigins)();
    io = new socket_io_1.Server(httpServer, {
        cors: {
            origin: (origin, callback) => {
                if ((0, security_config_js_1.isOriginAllowed)(origin, allowedOrigins)) {
                    return callback(null, true);
                }
                return callback(new Error("Not allowed by CORS"));
            },
            credentials: true,
        },
    });
    io.use(async (socket, next) => {
        try {
            const token = extractSocketToken(socket);
            if (!token) {
                return next(new Error("Authentication required"));
            }
            const decoded = (0, jwt_helper_js_1.verifyAccessToken)(token);
            if (!decoded?.userId || !mongoose_1.default.Types.ObjectId.isValid(decoded.userId)) {
                return next(new Error("Invalid authentication token"));
            }
            const user = await user_model_js_1.User.findById(decoded.userId).select("role status email permissionsOverride");
            if (!user || user.status !== "active") {
                return next(new Error("Authentication failed: account inactive"));
            }
            if (user.role === "STUDENT") {
                const { Student } = await import("../models/student.model.js");
                const student = await Student.findOne({
                    $or: [{ userId: user._id }, { email: user.email.toLowerCase() }],
                })
                    .select("status")
                    .lean();
                if (student &&
                    ["suspended", "inactive", "pending_activation"].includes(student.status)) {
                    return next(new Error("Student account is not active"));
                }
            }
            else if (!ADMIN_ROLES.has(user.role) && user.role !== "CLIENT" && user.role !== "USER") {
                const { Employee } = await import("../models/employee.model.js");
                const emp = await Employee.findOne({
                    $or: [{ userId: user._id }, { email: user.email.toLowerCase() }],
                })
                    .select("status")
                    .lean();
                if (emp && ["suspended", "deactivated", "terminated"].includes(emp.status)) {
                    return next(new Error("Account suspended or deactivated"));
                }
            }
            const authz = await permission_service_js_1.PermissionService.resolveAuthorizationForUser({
                _id: user._id,
                role: user.role,
                email: user.email,
                status: user.status,
                permissionsOverride: user.permissionsOverride,
            });
            const verifiedUser = {
                userId: user._id.toString(),
                email: user.email,
                role: user.role,
                permissions: authz.permissions,
                employeeId: authz.employeeId,
            };
            socket.user = verifiedUser;
            socket.data.user = verifiedUser;
            next();
        }
        catch {
            next(new Error("Authentication error"));
        }
    });
    io.on("connection", async (socket) => {
        const verifiedUser = socket.data?.user || socket.user;
        if (!verifiedUser) {
            socket.disconnect(true);
            return;
        }
        // Automatically join administrative room for authorized operators
        if (ADMIN_ROLES.has(verifiedUser.role)) {
            socket.join("admin_room");
        }
        else if (INTERNAL_STAFF_ROLES.has(verifiedUser.role)) {
            socket.join("staff_room");
        }
        // Join user's personal private room for direct notifications
        socket.join(`user_${verifiedUser.userId}`);
        if (verifiedUser.role === "CLIENT") {
            try {
                const { ClientAccount } = await import("../models/client.model.js");
                const client = await ClientAccount.findOne({ userId: verifiedUser.userId })
                    .select("_id")
                    .lean();
                if (client) {
                    socket.join(`client_${client._id.toString()}`);
                }
            }
            catch {
                // Non-fatal
            }
        }
        else if (verifiedUser.role === "STUDENT") {
            try {
                const { Student } = await import("../models/student.model.js");
                const student = await Student.findOne({ userId: verifiedUser.userId })
                    .select("_id")
                    .lean();
                if (student) {
                    socket.join(`student_${student._id.toString()}`);
                }
            }
            catch {
                // Non-fatal
            }
        }
        socket.on("join_project_room", async (projectId) => {
            try {
                const allowed = await authorizeProjectRoom(verifiedUser, projectId);
                if (allowed) {
                    socket.join(`project_${projectId}`);
                }
                else {
                    socket.emit("socket_error", {
                        code: "FORBIDDEN",
                        message: "Access denied to project room",
                    });
                }
            }
            catch {
                socket.emit("socket_error", {
                    code: "ERROR",
                    message: "Unable to verify project room authorization",
                });
            }
        });
        socket.on("join_channel", async (channelId) => {
            try {
                const allowed = await authorizeChannelAccess(verifiedUser, channelId);
                if (allowed) {
                    socket.join(channelId.trim());
                }
                else {
                    socket.emit("socket_error", {
                        code: "FORBIDDEN",
                        message: "Access denied to requested channel",
                    });
                }
            }
            catch {
                socket.emit("socket_error", {
                    code: "ERROR",
                    message: "Unable to verify channel authorization",
                });
            }
        });
        socket.on("leave_channel", (channelId) => {
            if (typeof channelId !== "string")
                return;
            const trimmed = channelId.trim();
            if (!trimmed ||
                RESERVED_ROOM_PREFIXES.some((prefix) => trimmed === prefix || trimmed.startsWith(prefix))) {
                return;
            }
            socket.leave(trimmed);
        });
        socket.on("error", (err) => {
            console.warn(`[Socket.IO] Socket error for ${socket.id}:`, err?.message || err);
        });
        socket.on("disconnect", () => {
            // Connection closed cleanly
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
/**
 * Scopes operational broadcasts to authorized rooms (defaults to admin_room).
 * Never emits private payloads globally across all connected sockets.
 */
const broadcastEvent = (event, payload, rooms = ["admin_room"]) => {
    if (!io)
        return;
    const targetRooms = rooms.length > 0 ? rooms : ["admin_room"];
    let emitter = io.to(targetRooms[0]);
    for (let i = 1; i < targetRooms.length; i++) {
        emitter = emitter.to(targetRooms[i]);
    }
    emitter.emit(event, payload || { timestamp: new Date().toISOString() });
    emitter.emit("dashboard_update", { event, timestamp: new Date().toISOString() });
};
exports.broadcastEvent = broadcastEvent;
