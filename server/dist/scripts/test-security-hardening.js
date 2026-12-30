"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_http_1 = __importDefault(require("node:http"));
const mongoose_1 = __importDefault(require("mongoose"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const socket_io_client_1 = require("socket.io-client");
const security_config_js_1 = require("../config/security.config.js");
const app_js_1 = require("../app.js");
const jwt_helper_js_1 = require("../helpers/jwt.helper.js");
const index_js_1 = require("../socket/index.js");
const user_model_js_1 = require("../models/user.model.js");
const project_model_js_1 = require("../models/project.model.js");
const client_model_js_1 = require("../models/client.model.js");
const employee_model_js_1 = require("../models/employee.model.js");
const student_model_js_1 = require("../models/student.model.js");
const permission_service_js_1 = require("../services/permission.service.js");
const notification_model_js_1 = require("../models/notification.model.js");
const internship_offer_model_js_1 = require("../models/internship-offer.model.js");
const permission_registry_js_1 = require("../registry/permission-registry.js");
function withEnv(overrides, fn) {
    const backup = {};
    for (const key of Object.keys(overrides)) {
        backup[key] = process.env[key];
        if (overrides[key] === undefined) {
            delete process.env[key];
        }
        else {
            process.env[key] = overrides[key];
        }
    }
    const restore = () => {
        for (const key of Object.keys(overrides)) {
            if (backup[key] === undefined) {
                delete process.env[key];
            }
            else {
                process.env[key] = backup[key];
            }
        }
    };
    try {
        const result = fn();
        if (result && typeof result.then === "function") {
            return result.finally(restore);
        }
        restore();
    }
    catch (err) {
        restore();
        throw err;
    }
}
async function runCorsTests() {
    console.log("▶ Running CORS security tests...");
    // 1. Missing production allowlist fails startup
    await withEnv({
        NODE_ENV: "production",
        CLIENT_URL: undefined,
        FRONTEND_URL: undefined,
        ALLOWED_ORIGINS: undefined,
    }, () => {
        strict_1.default.throws(() => (0, security_config_js_1.getAllowedOrigins)(), /must be configured/);
        strict_1.default.throws(() => (0, app_js_1.createApp)(), /must be configured/);
    });
    // 2. Wildcard *.vercel.app rejected in config
    await withEnv({
        NODE_ENV: "production",
        CLIENT_URL: "https://*.vercel.app",
        FRONTEND_URL: undefined,
        ALLOWED_ORIGINS: undefined,
    }, () => {
        strict_1.default.throws(() => (0, security_config_js_1.getAllowedOrigins)(), /Invalid or wildcard CORS origin/);
    });
    // 3. HTTP request tests against ephemeral Express server in production mode
    await withEnv({
        NODE_ENV: "production",
        CLIENT_URL: "https://softverra.tech",
        FRONTEND_URL: "https://softverra.tech",
        ALLOWED_ORIGINS: "https://admin.softverra.tech",
        JWT_SECRET: "prod_test_access_secret_minimum_32_characters_long_1234",
        JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
        MONGO_URI: "mongodb+srv://user:pass@cluster0.example.mongodb.net/softverra",
    }, async () => {
        const app = (0, app_js_1.createApp)();
        const server = node_http_1.default.createServer(app);
        await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
        const addr = server.address();
        const baseUrl = `http://127.0.0.1:${addr.port}`;
        try {
            // Trusted origin accepted
            const okRes = await fetch(`${baseUrl}/`, {
                headers: { Origin: "https://softverra.tech" },
            });
            strict_1.default.equal(okRes.status, 200);
            strict_1.default.equal(okRes.headers.get("access-control-allow-origin"), "https://softverra.tech");
            strict_1.default.equal(okRes.headers.get("access-control-allow-credentials"), "true");
            // OPTIONS preflight works for trusted origin
            const preflightRes = await fetch(`${baseUrl}/api/v1/health`, {
                method: "OPTIONS",
                headers: {
                    Origin: "https://softverra.tech",
                    "Access-Control-Request-Method": "POST",
                },
            });
            strict_1.default.equal(preflightRes.status, 204);
            strict_1.default.equal(preflightRes.headers.get("access-control-allow-origin"), "https://softverra.tech");
            // Untrusted vercel.app origin rejected
            const evilVercelRes = await fetch(`${baseUrl}/`, {
                headers: { Origin: "https://evil-phishing.vercel.app" },
            });
            strict_1.default.equal(evilVercelRes.status, 403);
            strict_1.default.equal(evilVercelRes.headers.get("access-control-allow-origin"), null);
            // Arbitrary untrusted origin rejected
            const evilRes = await fetch(`${baseUrl}/`, {
                headers: { Origin: "https://attacker.example.com" },
            });
            strict_1.default.equal(evilRes.status, 403);
            strict_1.default.equal(evilRes.headers.get("access-control-allow-origin"), null);
            // No-origin health check / server-to-server allowed
            const noOriginRes = await fetch(`${baseUrl}/`);
            strict_1.default.equal(noOriginRes.status, 200);
        }
        finally {
            await new Promise((resolve) => server.close(() => resolve()));
        }
    });
    console.log("✅ CORS tests passed.");
}
async function runJwtTests() {
    console.log("▶ Running JWT security tests...");
    // Missing production secrets fail startup
    await withEnv({
        NODE_ENV: "production",
        JWT_SECRET: undefined,
        JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
        CLIENT_URL: "https://softverra.tech",
        MONGO_URI: "mongodb+srv://user:pass@cluster0.example.mongodb.net/softverra",
    }, () => {
        strict_1.default.throws(() => (0, security_config_js_1.getJwtAccessSecret)(), /JWT_SECRET must be configured/);
        strict_1.default.throws(() => (0, security_config_js_1.validateProductionSecurityConfig)(), /JWT_SECRET/);
    });
    // Equal access and refresh secrets rejected in production
    await withEnv({
        NODE_ENV: "production",
        JWT_SECRET: "identical_secret_value_minimum_32_characters_long",
        JWT_REFRESH_SECRET: "identical_secret_value_minimum_32_characters_long",
    }, () => {
        strict_1.default.throws(() => (0, security_config_js_1.getJwtAccessSecret)(), /separate secrets/);
        strict_1.default.throws(() => (0, security_config_js_1.getJwtRefreshSecret)(), /separate secrets/);
    });
    // Valid token, invalid token, expired token, refresh token
    await withEnv({
        NODE_ENV: "production",
        JWT_SECRET: "prod_test_access_secret_minimum_32_characters_long_1234",
        JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
    }, () => {
        const access = (0, jwt_helper_js_1.generateAccessToken)({ userId: "507f1f77bcf86cd799439011", role: "ADMIN" });
        const decodedAccess = (0, jwt_helper_js_1.verifyAccessToken)(access);
        strict_1.default.equal(decodedAccess.userId, "507f1f77bcf86cd799439011");
        const refresh = (0, jwt_helper_js_1.generateRefreshToken)({ userId: "507f1f77bcf86cd799439011" });
        const decodedRefresh = (0, jwt_helper_js_1.verifyRefreshToken)(refresh);
        strict_1.default.equal(decodedRefresh.userId, "507f1f77bcf86cd799439011");
        // Cross-secret verification must fail
        strict_1.default.throws(() => (0, jwt_helper_js_1.verifyAccessToken)(refresh));
        // Invalid token rejected
        strict_1.default.throws(() => (0, jwt_helper_js_1.verifyAccessToken)("invalid.jwt.token"));
        // Expired token rejected
        const expired = jsonwebtoken_1.default.sign({ userId: "507f1f77bcf86cd799439011" }, "prod_test_access_secret_minimum_32_characters_long_1234", { expiresIn: -10 });
        strict_1.default.throws(() => (0, jwt_helper_js_1.verifyAccessToken)(expired));
    });
    console.log("✅ JWT tests passed.");
}
async function runDatabaseTests() {
    console.log("▶ Running MongoDB config security tests...");
    // Missing production MONGO_URI fails safely
    await withEnv({ NODE_ENV: "production", MONGO_URI: undefined }, () => {
        strict_1.default.throws(() => (0, security_config_js_1.getValidatedMongoUri)(), /MONGO_URI must be configured/);
    });
    // Localhost MONGO_URI rejected in production
    await withEnv({ NODE_ENV: "production", MONGO_URI: "mongodb://127.0.0.1:27017/nuvexora_db" }, () => {
        strict_1.default.throws(() => (0, security_config_js_1.getValidatedMongoUri)(), /cannot point to localhost/);
    });
    // Credential redaction
    const redacted = (0, security_config_js_1.redactMongoUri)("mongodb+srv://adminUser:SuperSecretPass@cluster0.mongodb.net/db");
    strict_1.default.equal(redacted.includes("SuperSecretPass"), false);
    strict_1.default.equal(redacted, "mongodb+srv://***:***@cluster0.mongodb.net/db");
    // Development config still works
    await withEnv({ NODE_ENV: "development", MONGO_URI: undefined }, () => {
        const uri = (0, security_config_js_1.getValidatedMongoUri)();
        strict_1.default.ok(uri.startsWith("mongodb://"));
    });
    console.log("✅ MongoDB config tests passed.");
}
async function runSocketTests() {
    console.log("▶ Running Socket.IO security & room isolation tests...");
    const adminId = new mongoose_1.default.Types.ObjectId().toString();
    const studentId = new mongoose_1.default.Types.ObjectId().toString();
    const clientAUserId = new mongoose_1.default.Types.ObjectId().toString();
    const clientBUserId = new mongoose_1.default.Types.ObjectId().toString();
    const clientAAccountId = new mongoose_1.default.Types.ObjectId().toString();
    const clientBAccountId = new mongoose_1.default.Types.ObjectId().toString();
    const projectAId = new mongoose_1.default.Types.ObjectId().toString();
    const projectBId = new mongoose_1.default.Types.ObjectId().toString();
    const empId = new mongoose_1.default.Types.ObjectId().toString();
    // Stub Mongoose queries cleanly in-memory (no production DB touched)
    const origUserFindById = user_model_js_1.User.findById;
    const origProjectFindById = project_model_js_1.Project.findById;
    const origClientFindOne = client_model_js_1.ClientAccount.findOne;
    const origEmployeeFindById = employee_model_js_1.Employee.findById;
    const origEmployeeFindOne = employee_model_js_1.Employee.findOne;
    const origStudentFindOne = student_model_js_1.Student.findOne;
    const origResolveAuthz = permission_service_js_1.PermissionService.resolveAuthorizationForUser;
    const userMap = new Map([
        [adminId, { _id: adminId, email: "admin@softverra.tech", role: "ADMIN", status: "active", permissionsOverride: [] }],
        [studentId, { _id: studentId, email: "student@softverra.tech", role: "STUDENT", status: "active", permissionsOverride: [] }],
        [clientAUserId, { _id: clientAUserId, email: "clienta@example.com", role: "CLIENT", status: "active", permissionsOverride: [] }],
        [clientBUserId, { _id: clientBUserId, email: "clientb@example.com", role: "CLIENT", status: "active", permissionsOverride: [] }],
    ]);
    user_model_js_1.User.findById = (id) => ({
        select: () => ({
            lean: async () => userMap.get(String(id)) || null,
        }),
    });
    // Also support non-.lean() call in socket handshake
    user_model_js_1.User.findById = (id) => {
        const doc = userMap.get(String(id)) || null;
        return {
            select: () => Object.assign(Promise.resolve(doc), {
                lean: async () => doc,
            }),
        };
    };
    project_model_js_1.Project.findById = (id) => ({
        select: () => ({
            lean: async () => {
                if (id === projectAId)
                    return { _id: projectAId, clientId: clientAAccountId };
                if (id === projectBId)
                    return { _id: projectBId, clientId: clientBAccountId };
                return null;
            },
        }),
    });
    client_model_js_1.ClientAccount.findOne = (query) => ({
        select: () => ({
            lean: async () => {
                if (String(query?.userId) === clientAUserId)
                    return { _id: clientAAccountId };
                if (String(query?.userId) === clientBUserId)
                    return { _id: clientBAccountId };
                return null;
            },
        }),
    });
    employee_model_js_1.Employee.findById = (id) => ({
        select: () => ({
            lean: async () => (id === empId ? { _id: empId, status: "active" } : null),
        }),
    });
    employee_model_js_1.Employee.findOne = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });
    student_model_js_1.Student.findOne = () => ({
        select: () => ({
            lean: async () => ({ _id: new mongoose_1.default.Types.ObjectId(), status: "active" }),
        }),
    });
    permission_service_js_1.PermissionService.resolveAuthorizationForUser = async (u) => ({
        permissions: u.role === "ADMIN" ? ["*"] : [],
        revision: 1,
        resourceScopes: {},
    });
    try {
        // 1. Unit authorization checks
        const adminCtx = { userId: adminId, email: "admin@softverra.tech", role: "ADMIN", permissions: ["*"] };
        const studentCtx = { userId: studentId, email: "student@softverra.tech", role: "STUDENT", permissions: [] };
        const clientACtx = { userId: clientAUserId, email: "clienta@example.com", role: "CLIENT", permissions: [] };
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(studentCtx, "admin_room"), false);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(studentCtx, "general"), false);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(studentCtx, `chat-emp-${empId}`), false);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(clientACtx, "admin_room"), false);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(clientACtx, `user_${clientBUserId}`), false);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(clientACtx, `chat-usr-${clientBUserId}`), false);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(clientACtx, `chat-client-${clientBAccountId}`), false);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(clientACtx, `chat-client-${clientAAccountId}`), true);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(clientACtx, `chat-emp-${empId}`), true);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(adminCtx, "general"), true);
        strict_1.default.equal(await (0, index_js_1.authorizeChannelAccess)(adminCtx, "random-unknown-room"), false);
        strict_1.default.equal(await (0, index_js_1.authorizeProjectRoom)(clientACtx, projectAId), true);
        strict_1.default.equal(await (0, index_js_1.authorizeProjectRoom)(clientACtx, projectBId), false);
        strict_1.default.equal(await (0, index_js_1.authorizeProjectRoom)(studentCtx, projectAId), false);
        strict_1.default.equal(await (0, index_js_1.authorizeProjectRoom)(adminCtx, projectBId), true);
        // 2. Live Socket.IO server handshake & isolation tests
        await withEnv({
            NODE_ENV: "production",
            CLIENT_URL: "https://softverra.tech",
            JWT_SECRET: "prod_test_access_secret_minimum_32_characters_long_1234",
            JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
            MONGO_URI: "mongodb+srv://user:pass@cluster0.example.mongodb.net/softverra",
        }, async () => {
            const httpServer = node_http_1.default.createServer();
            const io = (0, index_js_1.initSocketIO)(httpServer);
            await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
            const addr = httpServer.address();
            const socketUrl = `http://127.0.0.1:${addr.port}`;
            const connectSocket = (token) => new Promise((resolve, reject) => {
                const client = (0, socket_io_client_1.io)(socketUrl, {
                    transports: ["websocket"],
                    auth: token ? { token } : {},
                    reconnection: false,
                });
                client.on("connect", () => resolve(client));
                client.on("connect_error", (err) => {
                    client.close();
                    reject(err);
                });
            });
            try {
                // Unauthenticated connection rejected
                await strict_1.default.rejects(() => connectSocket(undefined), /Authentication required/);
                // Invalid token rejected
                await strict_1.default.rejects(() => connectSocket("bad.token.here"), /Authentication error/);
                // Connect verified Admin & Student sockets
                const adminToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: adminId, role: "ADMIN" });
                const studentToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: studentId, role: "STUDENT" });
                const adminSocket = await connectSocket(adminToken);
                const studentSocket = await connectSocket(studentToken);
                // Student attempts to join admin_room -> receives FORBIDDEN socket_error
                const studentErrPromise = new Promise((resolve) => {
                    studentSocket.once("socket_error", resolve);
                });
                studentSocket.emit("join_channel", "admin_room");
                const studentErr = await studentErrPromise;
                strict_1.default.equal(studentErr.code, "FORBIDDEN");
                // Private broadcastEvent reaches adminSocket, NOT studentSocket
                let studentReceivedPrivate = false;
                studentSocket.on("private_admin_alert", () => {
                    studentReceivedPrivate = true;
                });
                const adminReceivedPromise = new Promise((resolve) => {
                    adminSocket.once("private_admin_alert", resolve);
                });
                (0, index_js_1.broadcastEvent)("private_admin_alert", { secretCount: 42 });
                const adminPayload = await adminReceivedPromise;
                strict_1.default.equal(adminPayload.secretCount, 42);
                await new Promise((r) => setTimeout(r, 150));
                strict_1.default.equal(studentReceivedPrivate, false);
                adminSocket.close();
                studentSocket.close();
                // Cross-client project room isolation & employee assignment authorization (live socket)
                const clientAToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: clientAUserId, role: "CLIENT" });
                const clientASocket = await connectSocket(clientAToken);
                const clientAErrPromise = new Promise((resolve) => {
                    clientASocket.once("socket_error", resolve);
                });
                clientASocket.emit("join_project_room", projectBId);
                const clientAErr = await clientAErrPromise;
                strict_1.default.equal(clientAErr.code, "FORBIDDEN");
                // Client A joins authorized projectAId and receives project_update
                clientASocket.emit("join_project_room", projectAId);
                await new Promise((r) => setTimeout(r, 80));
                const projUpdatePromise = new Promise((resolve) => {
                    clientASocket.once("project_update", resolve);
                });
                io.to(`project_${projectAId}`).emit("project_update", { projectId: projectAId });
                const projPayload = await projUpdatePromise;
                strict_1.default.equal(projPayload.projectId, projectAId);
                // Authorized chat functionality: Client A joins chat-emp-<empId> and receives new_chat_message
                clientASocket.emit("join_channel", `chat-emp-${empId}`);
                await new Promise((r) => setTimeout(r, 80));
                const chatPromise = new Promise((resolve) => {
                    clientASocket.once("new_chat_message", resolve);
                });
                io.to(`chat-emp-${empId}`).emit("new_chat_message", { channelId: `chat-emp-${empId}`, text: "Hello" });
                const chatPayload = await chatPromise;
                strict_1.default.equal(chatPayload.text, "Hello");
                clientASocket.close();
            }
            finally {
                io.close();
                await new Promise((resolve) => httpServer.close(() => resolve()));
            }
        });
    }
    finally {
        user_model_js_1.User.findById = origUserFindById;
        project_model_js_1.Project.findById = origProjectFindById;
        client_model_js_1.ClientAccount.findOne = origClientFindOne;
        employee_model_js_1.Employee.findById = origEmployeeFindById;
        employee_model_js_1.Employee.findOne = origEmployeeFindOne;
        student_model_js_1.Student.findOne = origStudentFindOne;
        permission_service_js_1.PermissionService.resolveAuthorizationForUser = origResolveAuthz;
    }
    console.log("✅ Socket.IO security tests passed.");
}
async function runRbacAndNotificationTests() {
    console.log("▶ Running RBAC offer-letters & admin notification isolation tests...");
    // 1. Offer-letter resource registered in permission registry
    const offerRes = (0, permission_registry_js_1.findResourceByAdminPath)("/admin/offer-letters");
    strict_1.default.ok(offerRes, "/admin/offer-letters must be registered in permission registry");
    strict_1.default.equal(offerRes.resourceKey, "offer_letters");
    strict_1.default.equal(offerRes.requiredViewPermission, "offer_letters.view");
    // 2. HTTP tests for offer-letter permissions & admin notification isolation
    const adminId = new mongoose_1.default.Types.ObjectId().toString();
    const clientId = new mongoose_1.default.Types.ObjectId().toString();
    const empWithPermId = new mongoose_1.default.Types.ObjectId().toString();
    const empNoPermId = new mongoose_1.default.Types.ObjectId().toString();
    const notifAdminId = new mongoose_1.default.Types.ObjectId().toString();
    const origUserFindById = user_model_js_1.User.findById;
    const origResolveAuthz = permission_service_js_1.PermissionService.resolveAuthorizationForUser;
    const origNotifFind = notification_model_js_1.Notification.find;
    const origNotifCount = notification_model_js_1.Notification.countDocuments;
    const origNotifUpdateMany = notification_model_js_1.Notification.updateMany;
    const origNotifFindOneAndUpdate = notification_model_js_1.Notification.findOneAndUpdate;
    const origOfferFind = internship_offer_model_js_1.InternshipOffer.find;
    const users = new Map([
        [adminId, { _id: adminId, email: "admin@softverra.tech", name: "Admin", role: "ADMIN", status: "active", permissionsOverride: [] }],
        [clientId, { _id: clientId, email: "client@example.com", name: "Client", role: "CLIENT", status: "active", permissionsOverride: [] }],
        [empWithPermId, { _id: empWithPermId, email: "hr@softverra.tech", name: "HR", role: "EMPLOYEE", status: "active", permissionsOverride: [] }],
        [empNoPermId, { _id: empNoPermId, email: "dev@softverra.tech", name: "Dev", role: "EMPLOYEE", status: "active", permissionsOverride: [] }],
    ]);
    let lastNotifQuery = null;
    let lastNotifUpdateQuery = null;
    user_model_js_1.User.findById = (id) => ({
        select: async () => users.get(String(id)) || null,
    });
    permission_service_js_1.PermissionService.resolveAuthorizationForUser = async (u) => {
        if (u.role === "ADMIN")
            return { permissions: ["*"], revision: 1, resourceScopes: {} };
        if (String(u._id) === empWithPermId) {
            return { permissions: ["offer_letters.view", "dashboard.view"], revision: 1, resourceScopes: {} };
        }
        return { permissions: [], revision: 1, resourceScopes: {} };
    };
    notification_model_js_1.Notification.find = (query) => {
        lastNotifQuery = query;
        return {
            sort: () => ({
                limit: () => ({
                    lean: async () => [
                        { _id: notifAdminId, recipientId: query.recipientId, title: "Admin Alert", isRead: false },
                    ],
                }),
            }),
        };
    };
    notification_model_js_1.Notification.countDocuments = async () => 1;
    notification_model_js_1.Notification.updateMany = async () => ({ modifiedCount: 1 });
    notification_model_js_1.Notification.findOneAndUpdate = async (query) => {
        lastNotifUpdateQuery = query;
        if (String(query.recipientId) === adminId && String(query._id) === notifAdminId) {
            return { _id: notifAdminId, recipientId: adminId, isRead: true };
        }
        return null;
    };
    internship_offer_model_js_1.InternshipOffer.find = () => ({
        sort: () => ({
            lean: async () => [],
        }),
    });
    try {
        await withEnv({
            NODE_ENV: "production",
            CLIENT_URL: "https://softverra.tech",
            JWT_SECRET: "prod_test_access_secret_minimum_32_characters_long_1234",
            JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
            MONGO_URI: "mongodb+srv://user:pass@cluster0.example.mongodb.net/softverra",
        }, async () => {
            const app = (0, app_js_1.createApp)();
            const server = node_http_1.default.createServer(app);
            await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
            const addr = server.address();
            const baseUrl = `http://127.0.0.1:${addr.port}`;
            const adminToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: adminId, role: "ADMIN" });
            const clientToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: clientId, role: "CLIENT" });
            const empPermToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: empWithPermId, role: "EMPLOYEE" });
            const empNoPermToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: empNoPermId, role: "EMPLOYEE" });
            try {
                // Offer-letters: unpermitted employee & client denied (403); permitted employee & admin allowed (200)
                const offerDeniedClient = await fetch(`${baseUrl}/api/v1/admin/internship-offers`, {
                    headers: { Authorization: `Bearer ${clientToken}` },
                });
                strict_1.default.equal(offerDeniedClient.status, 403);
                const offerDeniedEmp = await fetch(`${baseUrl}/api/v1/admin/internship-offers`, {
                    headers: { Authorization: `Bearer ${empNoPermToken}` },
                });
                strict_1.default.equal(offerDeniedEmp.status, 403);
                const offerAllowedEmp = await fetch(`${baseUrl}/api/v1/admin/internship-offers`, {
                    headers: { Authorization: `Bearer ${empPermToken}` },
                });
                strict_1.default.equal(offerAllowedEmp.status, 200);
                // Notifications: client & unpermitted employee denied (403)
                const notifDeniedClient = await fetch(`${baseUrl}/api/v1/admin/notifications`, {
                    headers: { Authorization: `Bearer ${clientToken}` },
                });
                strict_1.default.equal(notifDeniedClient.status, 403);
                const notifDeniedEmp = await fetch(`${baseUrl}/api/v1/admin/notifications`, {
                    headers: { Authorization: `Bearer ${empNoPermToken}` },
                });
                strict_1.default.equal(notifDeniedEmp.status, 403);
                const readAllDenied = await fetch(`${baseUrl}/api/v1/admin/notifications/read-all`, {
                    method: "PATCH",
                    headers: { Authorization: `Bearer ${clientToken}` },
                });
                strict_1.default.equal(readAllDenied.status, 403);
                // Admin can fetch own notifications (recipientId strictly scoped to adminId)
                const notifOk = await fetch(`${baseUrl}/api/v1/admin/notifications`, {
                    headers: { Authorization: `Bearer ${adminToken}` },
                });
                strict_1.default.equal(notifOk.status, 200);
                strict_1.default.equal(lastNotifQuery.recipientId, adminId);
                // Cross-user notification isolation: empWithPerm cannot mark admin's notification as read (404)
                const crossUserRead = await fetch(`${baseUrl}/api/v1/admin/notifications/${notifAdminId}/read`, {
                    method: "PATCH",
                    headers: { Authorization: `Bearer ${empPermToken}` },
                });
                strict_1.default.equal(crossUserRead.status, 404);
                strict_1.default.equal(lastNotifUpdateQuery.recipientId, empWithPermId);
            }
            finally {
                await new Promise((resolve) => server.close(() => resolve()));
            }
        });
    }
    finally {
        user_model_js_1.User.findById = origUserFindById;
        permission_service_js_1.PermissionService.resolveAuthorizationForUser = origResolveAuthz;
        notification_model_js_1.Notification.find = origNotifFind;
        notification_model_js_1.Notification.countDocuments = origNotifCount;
        notification_model_js_1.Notification.updateMany = origNotifUpdateMany;
        notification_model_js_1.Notification.findOneAndUpdate = origNotifFindOneAndUpdate;
        internship_offer_model_js_1.InternshipOffer.find = origOfferFind;
    }
    console.log("✅ RBAC offer-letters & admin notification isolation tests passed.");
}
async function main() {
    await runCorsTests();
    await runJwtTests();
    await runDatabaseTests();
    await runSocketTests();
    await runRbacAndNotificationTests();
    console.log("\n🎉 All backend security hardening tests passed!");
}
main()
    .then(() => process.exit(0))
    .catch((err) => {
    console.error("❌ Security test failed:", err);
    process.exit(1);
});
