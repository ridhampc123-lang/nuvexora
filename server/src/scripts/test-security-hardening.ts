import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { io as ioClient } from "socket.io-client";
import {
  getAllowedOrigins,
  getJwtAccessSecret,
  getJwtRefreshSecret,
  getValidatedMongoUri,
  redactMongoUri,
  validateProductionSecurityConfig,
} from "../config/security.config.js";
import { createApp } from "../app.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "../helpers/jwt.helper.js";
import {
  authorizeChannelAccess,
  authorizeProjectRoom,
  broadcastEvent,
  initSocketIO,
} from "../socket/index.js";
import { User } from "../models/user.model.js";
import { Project } from "../models/project.model.js";
import { ClientAccount } from "../models/client.model.js";
import { Employee } from "../models/employee.model.js";
import { Student } from "../models/student.model.js";
import { PermissionService } from "../services/permission.service.js";
import { Notification } from "../models/notification.model.js";
import { InternshipOffer } from "../models/internship-offer.model.js";
import { findResourceByAdminPath } from "../registry/permission-registry.js";

function withEnv(overrides: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  const backup: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    backup[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }
  const restore = () => {
    for (const key of Object.keys(overrides)) {
      if (backup[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = backup[key];
      }
    }
  };
  try {
    const result = fn();
    if (result && typeof (result as Promise<void>).then === "function") {
      return (result as Promise<void>).finally(restore);
    }
    restore();
  } catch (err) {
    restore();
    throw err;
  }
}

async function runCorsTests() {
  console.log("▶ Running CORS security tests...");

  // 1. Missing production allowlist fails startup
  await withEnv(
    {
      NODE_ENV: "production",
      CLIENT_URL: undefined,
      FRONTEND_URL: undefined,
      ALLOWED_ORIGINS: undefined,
    },
    () => {
      assert.throws(() => getAllowedOrigins(), /must be configured/);
      assert.throws(() => createApp(), /must be configured/);
    }
  );

  // 2. Wildcard *.vercel.app rejected in config
  await withEnv(
    {
      NODE_ENV: "production",
      CLIENT_URL: "https://*.vercel.app",
      FRONTEND_URL: undefined,
      ALLOWED_ORIGINS: undefined,
    },
    () => {
      assert.throws(() => getAllowedOrigins(), /Invalid or wildcard CORS origin/);
    }
  );

  // 3. HTTP request tests against ephemeral Express server in production mode
  await withEnv(
    {
      NODE_ENV: "production",
      CLIENT_URL: "https://softverra.tech",
      FRONTEND_URL: "https://softverra.tech",
      ALLOWED_ORIGINS: "https://admin.softverra.tech",
      JWT_SECRET: "prod_test_access_secret_minimum_32_characters_long_1234",
      JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
      MONGO_URI: "mongodb+srv://user:pass@cluster0.example.mongodb.net/softverra",
    },
    async () => {
      const app = createApp();
      const server = http.createServer(app);
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const addr = server.address() as { port: number };
      const baseUrl = `http://127.0.0.1:${addr.port}`;

      try {
        // Trusted origin accepted
        const okRes = await fetch(`${baseUrl}/`, {
          headers: { Origin: "https://softverra.tech" },
        });
        assert.equal(okRes.status, 200);
        assert.equal(okRes.headers.get("access-control-allow-origin"), "https://softverra.tech");
        assert.equal(okRes.headers.get("access-control-allow-credentials"), "true");

        // OPTIONS preflight works for trusted origin
        const preflightRes = await fetch(`${baseUrl}/api/v1/health`, {
          method: "OPTIONS",
          headers: {
            Origin: "https://softverra.tech",
            "Access-Control-Request-Method": "POST",
          },
        });
        assert.equal(preflightRes.status, 204);
        assert.equal(
          preflightRes.headers.get("access-control-allow-origin"),
          "https://softverra.tech"
        );

        // Untrusted vercel.app origin rejected
        const evilVercelRes = await fetch(`${baseUrl}/`, {
          headers: { Origin: "https://evil-phishing.vercel.app" },
        });
        assert.equal(evilVercelRes.status, 403);
        assert.equal(evilVercelRes.headers.get("access-control-allow-origin"), null);

        // Arbitrary untrusted origin rejected
        const evilRes = await fetch(`${baseUrl}/`, {
          headers: { Origin: "https://attacker.example.com" },
        });
        assert.equal(evilRes.status, 403);
        assert.equal(evilRes.headers.get("access-control-allow-origin"), null);

        // No-origin health check / server-to-server allowed
        const noOriginRes = await fetch(`${baseUrl}/`);
        assert.equal(noOriginRes.status, 200);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    }
  );

  console.log("✅ CORS tests passed.");
}

async function runJwtTests() {
  console.log("▶ Running JWT security tests...");

  // Missing production secrets fail startup
  await withEnv(
    {
      NODE_ENV: "production",
      JWT_SECRET: undefined,
      JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
      CLIENT_URL: "https://softverra.tech",
      MONGO_URI: "mongodb+srv://user:pass@cluster0.example.mongodb.net/softverra",
    },
    () => {
      assert.throws(() => getJwtAccessSecret(), /JWT_SECRET must be configured/);
      assert.throws(() => validateProductionSecurityConfig(), /JWT_SECRET/);
    }
  );

  // Equal access and refresh secrets rejected in production
  await withEnv(
    {
      NODE_ENV: "production",
      JWT_SECRET: "identical_secret_value_minimum_32_characters_long",
      JWT_REFRESH_SECRET: "identical_secret_value_minimum_32_characters_long",
    },
    () => {
      assert.throws(() => getJwtAccessSecret(), /separate secrets/);
      assert.throws(() => getJwtRefreshSecret(), /separate secrets/);
    }
  );

  // Valid token, invalid token, expired token, refresh token
  await withEnv(
    {
      NODE_ENV: "production",
      JWT_SECRET: "prod_test_access_secret_minimum_32_characters_long_1234",
      JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
    },
    () => {
      const access = generateAccessToken({ userId: "507f1f77bcf86cd799439011", role: "ADMIN" });
      const decodedAccess = verifyAccessToken(access);
      assert.equal(decodedAccess.userId, "507f1f77bcf86cd799439011");

      const refresh = generateRefreshToken({ userId: "507f1f77bcf86cd799439011" });
      const decodedRefresh = verifyRefreshToken(refresh);
      assert.equal(decodedRefresh.userId, "507f1f77bcf86cd799439011");

      // Cross-secret verification must fail
      assert.throws(() => verifyAccessToken(refresh));

      // Invalid token rejected
      assert.throws(() => verifyAccessToken("invalid.jwt.token"));

      // Expired token rejected
      const expired = jwt.sign(
        { userId: "507f1f77bcf86cd799439011" },
        "prod_test_access_secret_minimum_32_characters_long_1234",
        { expiresIn: -10 }
      );
      assert.throws(() => verifyAccessToken(expired));
    }
  );

  console.log("✅ JWT tests passed.");
}

async function runDatabaseTests() {
  console.log("▶ Running MongoDB config security tests...");

  // Missing production MONGO_URI fails safely
  await withEnv({ NODE_ENV: "production", MONGO_URI: undefined }, () => {
    assert.throws(() => getValidatedMongoUri(), /MONGO_URI must be configured/);
  });

  // Localhost MONGO_URI rejected in production
  await withEnv(
    { NODE_ENV: "production", MONGO_URI: "mongodb://127.0.0.1:27017/nuvexora_db" },
    () => {
      assert.throws(() => getValidatedMongoUri(), /cannot point to localhost/);
    }
  );

  // Credential redaction
  const redacted = redactMongoUri("mongodb+srv://adminUser:SuperSecretPass@cluster0.mongodb.net/db");
  assert.equal(redacted.includes("SuperSecretPass"), false);
  assert.equal(redacted, "mongodb+srv://***:***@cluster0.mongodb.net/db");

  // Development config still works
  await withEnv({ NODE_ENV: "development", MONGO_URI: undefined }, () => {
    const uri = getValidatedMongoUri();
    assert.ok(uri.startsWith("mongodb://"));
  });

  console.log("✅ MongoDB config tests passed.");
}

async function runSocketTests() {
  console.log("▶ Running Socket.IO security & room isolation tests...");

  const adminId = new mongoose.Types.ObjectId().toString();
  const studentId = new mongoose.Types.ObjectId().toString();
  const clientAUserId = new mongoose.Types.ObjectId().toString();
  const clientBUserId = new mongoose.Types.ObjectId().toString();
  const clientAAccountId = new mongoose.Types.ObjectId().toString();
  const clientBAccountId = new mongoose.Types.ObjectId().toString();
  const projectAId = new mongoose.Types.ObjectId().toString();
  const projectBId = new mongoose.Types.ObjectId().toString();
  const empId = new mongoose.Types.ObjectId().toString();

  // Stub Mongoose queries cleanly in-memory (no production DB touched)
  const origUserFindById = User.findById;
  const origProjectFindById = Project.findById;
  const origClientFindOne = ClientAccount.findOne;
  const origEmployeeFindById = Employee.findById;
  const origEmployeeFindOne = Employee.findOne;
  const origStudentFindOne = Student.findOne;
  const origResolveAuthz = PermissionService.resolveAuthorizationForUser;

  const userMap = new Map<string, any>([
    [adminId, { _id: adminId, email: "admin@softverra.tech", role: "ADMIN", status: "active", permissionsOverride: [] }],
    [studentId, { _id: studentId, email: "student@softverra.tech", role: "STUDENT", status: "active", permissionsOverride: [] }],
    [clientAUserId, { _id: clientAUserId, email: "clienta@example.com", role: "CLIENT", status: "active", permissionsOverride: [] }],
    [clientBUserId, { _id: clientBUserId, email: "clientb@example.com", role: "CLIENT", status: "active", permissionsOverride: [] }],
  ]);

  (User as any).findById = (id: string) => ({
    select: () => ({
      lean: async () => userMap.get(String(id)) || null,
    }),
  });
  // Also support non-.lean() call in socket handshake
  (User as any).findById = (id: string) => {
    const doc = userMap.get(String(id)) || null;
    return {
      select: () =>
        Object.assign(Promise.resolve(doc), {
          lean: async () => doc,
        }),
    };
  };

  (Project as any).findById = (id: string) => ({
    select: () => ({
      lean: async () => {
        if (id === projectAId) return { _id: projectAId, clientId: clientAAccountId };
        if (id === projectBId) return { _id: projectBId, clientId: clientBAccountId };
        return null;
      },
    }),
  });

  (ClientAccount as any).findOne = (query: any) => ({
    select: () => ({
      lean: async () => {
        if (String(query?.userId) === clientAUserId) return { _id: clientAAccountId };
        if (String(query?.userId) === clientBUserId) return { _id: clientBAccountId };
        return null;
      },
    }),
  });

  (Employee as any).findById = (id: string) => ({
    select: () => ({
      lean: async () => (id === empId ? { _id: empId, status: "active" } : null),
    }),
  });

  (Employee as any).findOne = () => ({
    select: () => ({
      lean: async () => null,
    }),
  });

  (Student as any).findOne = () => ({
    select: () => ({
      lean: async () => ({ _id: new mongoose.Types.ObjectId(), status: "active" }),
    }),
  });

  (PermissionService as any).resolveAuthorizationForUser = async (u: any) => ({
    permissions: u.role === "ADMIN" ? ["*"] : [],
    revision: 1,
    resourceScopes: {},
  });

  try {
    // 1. Unit authorization checks
    const adminCtx = { userId: adminId, email: "admin@softverra.tech", role: "ADMIN", permissions: ["*"] };
    const studentCtx = { userId: studentId, email: "student@softverra.tech", role: "STUDENT", permissions: [] };
    const clientACtx = { userId: clientAUserId, email: "clienta@example.com", role: "CLIENT", permissions: [] };

    assert.equal(await authorizeChannelAccess(studentCtx, "admin_room"), false);
    assert.equal(await authorizeChannelAccess(studentCtx, "general"), false);
    assert.equal(await authorizeChannelAccess(studentCtx, `chat-emp-${empId}`), false);
    assert.equal(await authorizeChannelAccess(clientACtx, "admin_room"), false);
    assert.equal(await authorizeChannelAccess(clientACtx, `user_${clientBUserId}`), false);
    assert.equal(await authorizeChannelAccess(clientACtx, `chat-usr-${clientBUserId}`), false);
    assert.equal(await authorizeChannelAccess(clientACtx, `chat-client-${clientBAccountId}`), false);
    assert.equal(await authorizeChannelAccess(clientACtx, `chat-client-${clientAAccountId}`), true);
    assert.equal(await authorizeChannelAccess(clientACtx, `chat-emp-${empId}`), true);
    assert.equal(await authorizeChannelAccess(adminCtx, "general"), true);
    assert.equal(await authorizeChannelAccess(adminCtx, "random-unknown-room"), false);

    assert.equal(await authorizeProjectRoom(clientACtx, projectAId), true);
    assert.equal(await authorizeProjectRoom(clientACtx, projectBId), false);
    assert.equal(await authorizeProjectRoom(studentCtx, projectAId), false);
    assert.equal(await authorizeProjectRoom(adminCtx, projectBId), true);

    // 2. Live Socket.IO server handshake & isolation tests
    await withEnv(
      {
        NODE_ENV: "production",
        CLIENT_URL: "https://softverra.tech",
        JWT_SECRET: "prod_test_access_secret_minimum_32_characters_long_1234",
        JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
        MONGO_URI: "mongodb+srv://user:pass@cluster0.example.mongodb.net/softverra",
      },
      async () => {
        const httpServer = http.createServer();
        const io = initSocketIO(httpServer);
        await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
        const addr = httpServer.address() as { port: number };
        const socketUrl = `http://127.0.0.1:${addr.port}`;

        const connectSocket = (token?: string) =>
          new Promise<any>((resolve, reject) => {
            const client = ioClient(socketUrl, {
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
          await assert.rejects(() => connectSocket(undefined), /Authentication required/);

          // Invalid token rejected
          await assert.rejects(() => connectSocket("bad.token.here"), /Authentication error/);

          // Connect verified Admin & Student sockets
          const adminToken = generateAccessToken({ userId: adminId, role: "ADMIN" });
          const studentToken = generateAccessToken({ userId: studentId, role: "STUDENT" });

          const adminSocket = await connectSocket(adminToken);
          const studentSocket = await connectSocket(studentToken);

          // Student attempts to join admin_room -> receives FORBIDDEN socket_error
          const studentErrPromise = new Promise<any>((resolve) => {
            studentSocket.once("socket_error", resolve);
          });
          studentSocket.emit("join_channel", "admin_room");
          const studentErr = await studentErrPromise;
          assert.equal(studentErr.code, "FORBIDDEN");

          // Private broadcastEvent reaches adminSocket, NOT studentSocket
          let studentReceivedPrivate = false;
          studentSocket.on("private_admin_alert", () => {
            studentReceivedPrivate = true;
          });
          const adminReceivedPromise = new Promise<any>((resolve) => {
            adminSocket.once("private_admin_alert", resolve);
          });

          broadcastEvent("private_admin_alert", { secretCount: 42 });
          const adminPayload = await adminReceivedPromise;
          assert.equal(adminPayload.secretCount, 42);

          await new Promise((r) => setTimeout(r, 150));
          assert.equal(studentReceivedPrivate, false);

          adminSocket.close();
          studentSocket.close();

          // Cross-client project room isolation & employee assignment authorization (live socket)
          const clientAToken = generateAccessToken({ userId: clientAUserId, role: "CLIENT" });
          const clientASocket = await connectSocket(clientAToken);

          const clientAErrPromise = new Promise<any>((resolve) => {
            clientASocket.once("socket_error", resolve);
          });
          clientASocket.emit("join_project_room", projectBId);
          const clientAErr = await clientAErrPromise;
          assert.equal(clientAErr.code, "FORBIDDEN");

          // Client A joins authorized projectAId and receives project_update
          clientASocket.emit("join_project_room", projectAId);
          await new Promise((r) => setTimeout(r, 80));
          const projUpdatePromise = new Promise<any>((resolve) => {
            clientASocket.once("project_update", resolve);
          });
          io.to(`project_${projectAId}`).emit("project_update", { projectId: projectAId });
          const projPayload = await projUpdatePromise;
          assert.equal(projPayload.projectId, projectAId);

          // Authorized chat functionality: Client A joins chat-emp-<empId> and receives new_chat_message
          clientASocket.emit("join_channel", `chat-emp-${empId}`);
          await new Promise((r) => setTimeout(r, 80));
          const chatPromise = new Promise<any>((resolve) => {
            clientASocket.once("new_chat_message", resolve);
          });
          io.to(`chat-emp-${empId}`).emit("new_chat_message", { channelId: `chat-emp-${empId}`, text: "Hello" });
          const chatPayload = await chatPromise;
          assert.equal(chatPayload.text, "Hello");

          clientASocket.close();
        } finally {
          io.close();
          await new Promise<void>((resolve) => httpServer.close(() => resolve()));
        }
      }
    );
  } finally {
    (User as any).findById = origUserFindById;
    (Project as any).findById = origProjectFindById;
    (ClientAccount as any).findOne = origClientFindOne;
    (Employee as any).findById = origEmployeeFindById;
    (Employee as any).findOne = origEmployeeFindOne;
    (Student as any).findOne = origStudentFindOne;
    (PermissionService as any).resolveAuthorizationForUser = origResolveAuthz;
  }

  console.log("✅ Socket.IO security tests passed.");
}

async function runRbacAndNotificationTests() {
  console.log("▶ Running RBAC offer-letters & admin notification isolation tests...");

  // 1. Offer-letter resource registered in permission registry
  const offerRes = findResourceByAdminPath("/admin/offer-letters");
  assert.ok(offerRes, "/admin/offer-letters must be registered in permission registry");
  assert.equal(offerRes.resourceKey, "offer_letters");
  assert.equal(offerRes.requiredViewPermission, "offer_letters.view");

  // 2. HTTP tests for offer-letter permissions & admin notification isolation
  const adminId = new mongoose.Types.ObjectId().toString();
  const clientId = new mongoose.Types.ObjectId().toString();
  const empWithPermId = new mongoose.Types.ObjectId().toString();
  const empNoPermId = new mongoose.Types.ObjectId().toString();
  const notifAdminId = new mongoose.Types.ObjectId().toString();

  const origUserFindById = User.findById;
  const origResolveAuthz = PermissionService.resolveAuthorizationForUser;
  const origNotifFind = Notification.find;
  const origNotifCount = Notification.countDocuments;
  const origNotifUpdateMany = Notification.updateMany;
  const origNotifFindOneAndUpdate = Notification.findOneAndUpdate;
  const origOfferFind = InternshipOffer.find;

  const users = new Map<string, any>([
    [adminId, { _id: adminId, email: "admin@softverra.tech", name: "Admin", role: "ADMIN", status: "active", permissionsOverride: [] }],
    [clientId, { _id: clientId, email: "client@example.com", name: "Client", role: "CLIENT", status: "active", permissionsOverride: [] }],
    [empWithPermId, { _id: empWithPermId, email: "hr@softverra.tech", name: "HR", role: "EMPLOYEE", status: "active", permissionsOverride: [] }],
    [empNoPermId, { _id: empNoPermId, email: "dev@softverra.tech", name: "Dev", role: "EMPLOYEE", status: "active", permissionsOverride: [] }],
  ]);

  let lastNotifQuery: any = null;
  let lastNotifUpdateQuery: any = null;

  (User as any).findById = (id: string) => ({
    select: async () => users.get(String(id)) || null,
  });

  (PermissionService as any).resolveAuthorizationForUser = async (u: any) => {
    if (u.role === "ADMIN") return { permissions: ["*"], revision: 1, resourceScopes: {} };
    if (String(u._id) === empWithPermId) {
      return { permissions: ["offer_letters.view", "dashboard.view"], revision: 1, resourceScopes: {} };
    }
    return { permissions: [], revision: 1, resourceScopes: {} };
  };

  (Notification as any).find = (query: any) => {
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
  (Notification as any).countDocuments = async () => 1;
  (Notification as any).updateMany = async () => ({ modifiedCount: 1 });
  (Notification as any).findOneAndUpdate = async (query: any) => {
    lastNotifUpdateQuery = query;
    if (String(query.recipientId) === adminId && String(query._id) === notifAdminId) {
      return { _id: notifAdminId, recipientId: adminId, isRead: true };
    }
    return null;
  };
  (InternshipOffer as any).find = () => ({
    sort: () => ({
      lean: async () => [],
    }),
  });

  try {
    await withEnv(
      {
        NODE_ENV: "production",
        CLIENT_URL: "https://softverra.tech",
        JWT_SECRET: "prod_test_access_secret_minimum_32_characters_long_1234",
        JWT_REFRESH_SECRET: "prod_test_refresh_secret_minimum_32_characters_long_5678",
        MONGO_URI: "mongodb+srv://user:pass@cluster0.example.mongodb.net/softverra",
      },
      async () => {
        const app = createApp();
        const server = http.createServer(app);
        await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
        const addr = server.address() as { port: number };
        const baseUrl = `http://127.0.0.1:${addr.port}`;

        const adminToken = generateAccessToken({ userId: adminId, role: "ADMIN" });
        const clientToken = generateAccessToken({ userId: clientId, role: "CLIENT" });
        const empPermToken = generateAccessToken({ userId: empWithPermId, role: "EMPLOYEE" });
        const empNoPermToken = generateAccessToken({ userId: empNoPermId, role: "EMPLOYEE" });

        try {
          // Offer-letters: unpermitted employee & client denied (403); permitted employee & admin allowed (200)
          const offerDeniedClient = await fetch(`${baseUrl}/api/v1/admin/internship-offers`, {
            headers: { Authorization: `Bearer ${clientToken}` },
          });
          assert.equal(offerDeniedClient.status, 403);

          const offerDeniedEmp = await fetch(`${baseUrl}/api/v1/admin/internship-offers`, {
            headers: { Authorization: `Bearer ${empNoPermToken}` },
          });
          assert.equal(offerDeniedEmp.status, 403);

          const offerAllowedEmp = await fetch(`${baseUrl}/api/v1/admin/internship-offers`, {
            headers: { Authorization: `Bearer ${empPermToken}` },
          });
          assert.equal(offerAllowedEmp.status, 200);

          // Notifications: client & unpermitted employee denied (403)
          const notifDeniedClient = await fetch(`${baseUrl}/api/v1/admin/notifications`, {
            headers: { Authorization: `Bearer ${clientToken}` },
          });
          assert.equal(notifDeniedClient.status, 403);

          const notifDeniedEmp = await fetch(`${baseUrl}/api/v1/admin/notifications`, {
            headers: { Authorization: `Bearer ${empNoPermToken}` },
          });
          assert.equal(notifDeniedEmp.status, 403);

          const readAllDenied = await fetch(`${baseUrl}/api/v1/admin/notifications/read-all`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${clientToken}` },
          });
          assert.equal(readAllDenied.status, 403);

          // Admin can fetch own notifications (recipientId strictly scoped to adminId)
          const notifOk = await fetch(`${baseUrl}/api/v1/admin/notifications`, {
            headers: { Authorization: `Bearer ${adminToken}` },
          });
          assert.equal(notifOk.status, 200);
          assert.equal(lastNotifQuery.recipientId, adminId);

          // Cross-user notification isolation: empWithPerm cannot mark admin's notification as read (404)
          const crossUserRead = await fetch(`${baseUrl}/api/v1/admin/notifications/${notifAdminId}/read`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${empPermToken}` },
          });
          assert.equal(crossUserRead.status, 404);
          assert.equal(lastNotifUpdateQuery.recipientId, empWithPermId);
        } finally {
          await new Promise<void>((resolve) => server.close(() => resolve()));
        }
      }
    );
  } finally {
    (User as any).findById = origUserFindById;
    (PermissionService as any).resolveAuthorizationForUser = origResolveAuthz;
    (Notification as any).find = origNotifFind;
    (Notification as any).countDocuments = origNotifCount;
    (Notification as any).updateMany = origNotifUpdateMany;
    (Notification as any).findOneAndUpdate = origNotifFindOneAndUpdate;
    (InternshipOffer as any).find = origOfferFind;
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
