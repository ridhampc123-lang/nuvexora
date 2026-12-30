import mongoose from "mongoose";
import { Employee } from "../models/employee.model.js";
import { User } from "../models/user.model.js";
import { RefreshToken } from "../models/refresh-token.model.js";
import { PermissionResource } from "../models/permission-resource.model.js";
import { EmployeePermission, ResourceScope } from "../models/employee-permission.model.js";
import { PermissionRevision } from "../models/permission-revision.model.js";
import { PermissionAuditLog, PermissionAuditAction } from "../models/permission-audit-log.model.js";
import {
  PERMISSION_RESOURCE_REGISTRY,
  getDelegablePermissionKeys,
  getResourceByKey,
} from "../registry/permission-registry.js";
import { ApiError } from "../utils/api-error.js";
import { getIO } from "../socket/index.js";

export interface PagePermissionInput {
  resourceKey: string;
  allowedActions: string[];
  scope?: ResourceScope;
}

export interface RequestMeta {
  ipAddress: string;
  userAgent: string;
}

/**
 * Runs a callback inside a MongoDB transaction when supported (replica set),
 * cleanly falling back to non-transactional execution on standalone mongod.
 */
export async function withOptionalTransaction<T>(
  fn: (session: mongoose.ClientSession | null) => Promise<T>
): Promise<T> {
  let session: mongoose.ClientSession | null = null;
  try {
    session = await mongoose.startSession();
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err: any) {
    const msg = String(err?.message || "");
    const isStandaloneError =
      err?.code === 20 ||
      err?.codeName === "IllegalOperation" ||
      msg.includes("Transaction numbers are only allowed on a replica set") ||
      msg.includes("Sessions are not supported");
    if (isStandaloneError) {
      return await fn(null);
    }
    throw err;
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }
}

export class PermissionService {
  /**
   * Authoritative server-side authorization resolver invoked on every protected request.
   * Never trusts JWT permission claims or client-supplied state.
   */
  static async resolveAuthorizationForUser(user: {
    _id: mongoose.Types.ObjectId | string;
    role: string;
    email: string;
    status: string;
    permissionsOverride?: string[];
  }) {
    const userId = user._id.toString();

    if (user.role === "SUPER_ADMIN") {
      return {
        permissions: ["*"],
        employeeId: undefined as string | undefined,
        employeeStatus: "active" as string,
        revision: 1,
        resourceScopes: {} as Record<string, string>,
      };
    }

    if (user.role === "STUDENT") {
      const { Student } = await import("../models/student.model.js");
      const student = await Student.findOne({
        $or: [{ userId: user._id }, { email: user.email.toLowerCase() }],
      })
        .select("_id status")
        .lean();
      if (student && ["suspended", "inactive", "pending_activation"].includes(student.status)) {
        throw new ApiError(403, `Student account is ${student.status}. Access is blocked.`);
      }
      return {
        permissions: ["student.portal"],
        employeeId: undefined as string | undefined,
        employeeStatus: "active" as string,
        revision: 1,
        resourceScopes: {} as Record<string, string>,
        userId,
      };
    }

    // Look up linked Employee profile
    const employee = await Employee.findOne({
      $or: [{ userId: user._id }, { email: user.email.toLowerCase() }],
    })
      .select("_id status userId")
      .lean();

    if (employee && ["suspended", "deactivated", "terminated"].includes(employee.status)) {
      throw new ApiError(403, `Employee account is ${employee.status}. Access is blocked.`);
    }

    const permissionQuery = employee
      ? { $or: [{ employeeId: employee._id }, { userId: user._id }] }
      : { userId: user._id };

    const [empPerms, revDoc, activeResources] = await Promise.all([
      EmployeePermission.find(permissionQuery).lean(),
      employee
        ? PermissionRevision.findOne({ employeeId: employee._id }).lean()
        : PermissionRevision.findOne({ userId: user._id }).lean(),
      PermissionResource.find({ isActive: true, isSuperAdminOnly: false })
        .select("resourceKey availableActions")
        .lean(),
    ]);

    const activeResourceMap = new Map<string, Set<string>>();
    for (const r of activeResources) {
      activeResourceMap.set(
        r.resourceKey,
        new Set((r.availableActions || []).map((a: any) => a.permissionKey))
      );
    }

    const delegableKeys = getDelegablePermissionKeys();
    const effectiveSet = new Set<string>();
    const resourceScopes: Record<string, string> = {};

    for (const ep of empPerms) {
      const allowedSet = activeResourceMap.get(ep.resourceKey);
      if (!allowedSet) continue; // Deny unregistered, inactive, or SuperAdminOnly resources
      resourceScopes[ep.resourceKey] = ep.scope || "assigned";
      for (const act of ep.allowedActions || []) {
        if (allowedSet.has(act) && delegableKeys.has(act)) {
          effectiveSet.add(act);
        }
      }
    }

    // Legacy permissionsOverride support (strictly filtered against delegable keys — never SuperAdmin keys)
    if (Array.isArray(user.permissionsOverride)) {
      for (const p of user.permissionsOverride) {
        if (p !== "*" && delegableKeys.has(p)) {
          effectiveSet.add(p);
        }
      }
    }

    return {
      permissions: Array.from(effectiveSet),
      employeeId: employee?._id?.toString(),
      employeeStatus: employee?.status || "active",
      revision: revDoc?.revision || 1,
      resourceScopes,
      userId,
    };
  }

  /**
   * Lists all dynamically registered PermissionResources from MongoDB (auto-synced).
   */
  static async getRegisteredResources(includeSuperAdminOnly: boolean = true) {
    const query: any = { isActive: true };
    if (!includeSuperAdminOnly) {
      query.isSuperAdminOnly = false;
    }
    const resources = await PermissionResource.find(query)
      .sort({ "visibility.order": 1, name: 1 })
      .lean();
    return resources;
  }

  /**
   * Retrieves complete employee profile, assigned permissions, revision, and access summary.
   */
  static async getEmployeeAccessProfile(employeeId: string) {
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      throw new ApiError(400, "Invalid employee ID");
    }

    const employee = await Employee.findById(employeeId)
      .populate("userId", "name email role status lastLoginAt createdAt")
      .populate("assignedProjects", "title status category")
      .lean();

    if (!employee) {
      throw new ApiError(404, "Employee record not found");
    }

    // Ensure user link is resolved if email matches
    let linkedUser: any = employee.userId;
    if (!linkedUser && employee.email) {
      linkedUser = await User.findOne({ email: employee.email.toLowerCase() })
        .select("name email role status createdAt")
        .lean();
    }

    const [resources, employeePermissions, revisionDoc, recentHistory] = await Promise.all([
      PermissionResource.find({ isActive: true }).sort({ "visibility.order": 1, name: 1 }).lean(),
      EmployeePermission.find({ employeeId: employee._id }).lean(),
      PermissionRevision.findOne({ employeeId: employee._id }).lean(),
      PermissionAuditLog.find({ employeeId: employee._id })
        .sort({ timestamp: -1 })
        .limit(50)
        .lean(),
    ]);

    const activeResourceKeys = new Set(resources.filter((r) => !r.isSuperAdminOnly).map((r) => r.resourceKey));
    const assignedPages = employeePermissions.filter(
      (ep) => activeResourceKeys.has(ep.resourceKey) && (ep.allowedActions?.length || 0) > 0
    );

    const totalActionsCount = assignedPages.reduce(
      (sum, ep) => sum + (ep.allowedActions?.length || 0),
      0
    );

    const accountStatus =
      employee.status === "suspended" || linkedUser?.status === "suspended"
        ? "suspended"
        : employee.status === "deactivated" ||
          employee.status === "terminated" ||
          linkedUser?.status === "deactivated" ||
          linkedUser?.status === "soft_deleted"
        ? "deactivated"
        : "active";

    return {
      employee: {
        ...employee,
        accountStatus,
        linkedUser: linkedUser || null,
      },
      resources,
      permissions: employeePermissions,
      summary: {
        assignedPagesCount: assignedPages.length,
        totalActionsCount,
        revision: revisionDoc?.revision || 1,
        lastPermissionUpdate: employee.lastPermissionUpdate || revisionDoc?.updatedAt || null,
      },
      auditHistory: recentHistory,
    };
  }

  /**
   * Saves full page & action permission set for an employee inside an atomic transaction.
   * Increments PermissionRevision and logs immutable PermissionAuditLog records.
   */
  static async saveEmployeePermissions(
    employeeId: string,
    pagesInput: PagePermissionInput[],
    adminUser: { userId: string; name?: string; email: string; role: string },
    meta: RequestMeta
  ) {
    if (adminUser.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "Only Super Administrators can manage employee page permissions.");
    }

    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      throw new ApiError(400, "Invalid employee ID");
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      throw new ApiError(404, "Employee not found");
    }

    // Resolve linked user account
    let linkedUser = employee.userId
      ? await User.findById(employee.userId).select("_id role email status")
      : await User.findOne({ email: employee.email.toLowerCase() }).select("_id role email status");

    if (linkedUser && !employee.userId) {
      employee.userId = linkedUser._id as any;
      await employee.save();
    }

    if (linkedUser?.role === "SUPER_ADMIN") {
      throw new ApiError(400, "Super Admin accounts have unrestricted system access and cannot be restricted here.");
    }

    // Validate every submitted resource and action against the centralized registry
    const activeResources = await PermissionResource.find({ isActive: true }).lean();
    const resourceMap = new Map(activeResources.map((r) => [r.resourceKey, r]));

    const normalizedMap = new Map<string, { allowedActions: string[]; scope: ResourceScope }>();

    for (const item of pagesInput) {
      const key = String(item.resourceKey || "").toLowerCase().trim();
      const resource = resourceMap.get(key) || getResourceByKey(key);

      if (!resource || !resource.isActive) {
        throw new ApiError(400, `Invalid or inactive resource key: '${key}'`);
      }

      if (resource.isSuperAdminOnly) {
        throw new ApiError(
          403,
          `Resource '${resource.name}' is restricted to Super Admin only and cannot be assigned to employees.`
        );
      }

      const validActionKeys = new Set((resource.availableActions || []).map((a) => a.permissionKey));
      const cleanActions: string[] = [];
      for (const act of item.allowedActions || []) {
        if (!validActionKeys.has(act)) {
          throw new ApiError(400, `Invalid action permission '${act}' for resource '${key}'`);
        }
        if (!cleanActions.includes(act)) {
          cleanActions.push(act);
        }
      }

      const allowedScopes: ResourceScope[] = ["all", "assigned", "department", "own"];
      const scope: ResourceScope = allowedScopes.includes(item.scope as ResourceScope)
        ? (item.scope as ResourceScope)
        : "assigned";

      if (cleanActions.length > 0) {
        normalizedMap.set(key, { allowedActions: cleanActions, scope });
      }
    }

    const result = await withOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};

      const existingPerms = await EmployeePermission.find({ employeeId: employee._id }, null, opts).lean();
      const prevMap = new Map(
        existingPerms.map((p) => [p.resourceKey, { allowedActions: p.allowedActions, scope: p.scope }])
      );

      // Determine changes per resource for granular audit trail
      const allTouchedKeys = new Set<string>([...prevMap.keys(), ...normalizedMap.keys()]);
      const auditEntries: Array<{
        action: PermissionAuditAction;
        resourceKey: string;
        resourceName: string;
        previousPermissions: any;
        newPermissions: any;
      }> = [];

      for (const key of allTouchedKeys) {
        const prev = prevMap.get(key) || null;
        const next = normalizedMap.get(key) || null;
        const resMeta = resourceMap.get(key) || getResourceByKey(key);
        const resName = resMeta?.name || key;

        const prevActions = [...(prev?.allowedActions || [])].sort();
        const nextActions = [...(next?.allowedActions || [])].sort();
        const actionsChanged = JSON.stringify(prevActions) !== JSON.stringify(nextActions);
        const scopeChanged = prev && next && prev.scope !== next.scope;

        if (!prev && next) {
          auditEntries.push({
            action: "GRANT_PAGE",
            resourceKey: key,
            resourceName: resName,
            previousPermissions: null,
            newPermissions: next,
          });
        } else if (prev && !next) {
          auditEntries.push({
            action: "REVOKE_PAGE",
            resourceKey: key,
            resourceName: resName,
            previousPermissions: prev,
            newPermissions: null,
          });
        } else if (prev && next && (actionsChanged || scopeChanged)) {
          auditEntries.push({
            action: "UPDATE_ACTIONS",
            resourceKey: key,
            resourceName: resName,
            previousPermissions: prev,
            newPermissions: next,
          });
        }
      }

      // Remove revoked resources
      const keptKeys = Array.from(normalizedMap.keys());
      await EmployeePermission.deleteMany(
        { employeeId: employee._id, resourceKey: { $nin: keptKeys } },
        opts
      );

      // Upsert granted resources (never creating duplicates due to unique index + findOneAndUpdate)
      for (const [resourceKey, config] of normalizedMap.entries()) {
        await EmployeePermission.findOneAndUpdate(
          { employeeId: employee._id, resourceKey },
          {
            $set: {
              userId: linkedUser?._id || employee.userId,
              allowedActions: config.allowedActions,
              scope: config.scope,
              assignedBy: new mongoose.Types.ObjectId(adminUser.userId),
            },
          },
          { upsert: true, new: true, ...opts }
        );
      }

      // Increment PermissionRevision atomically
      const revDoc = await PermissionRevision.findOneAndUpdate(
        { employeeId: employee._id },
        {
          $inc: { revision: 1 },
          $set: {
            userId: linkedUser?._id || employee.userId,
            lastUpdatedBy: new mongoose.Types.ObjectId(adminUser.userId),
          },
        },
        { upsert: true, new: true, ...opts }
      );

      const now = new Date();
      await Employee.findByIdAndUpdate(
        employee._id,
        { $set: { lastPermissionUpdate: now } },
        opts
      );

      // Persist immutable audit log entries
      if (auditEntries.length > 0) {
        await PermissionAuditLog.insertMany(
          auditEntries.map((entry) => ({
            employeeId: employee._id,
            targetUserId: linkedUser?._id || employee.userId,
            adminId: new mongoose.Types.ObjectId(adminUser.userId),
            adminName: adminUser.name || "Super Admin",
            adminEmail: adminUser.email,
            action: entry.action,
            resourceKey: entry.resourceKey,
            resourceName: entry.resourceName,
            previousPermissions: entry.previousPermissions,
            newPermissions: entry.newPermissions,
            revision: revDoc.revision,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            timestamp: now,
          })),
          opts
        );
      }

      return {
        revision: revDoc.revision,
        lastPermissionUpdate: now,
        changesRecorded: auditEntries.length,
        assignedPagesCount: keptKeys.length,
      };
    });

    // Instant real-time revocation / update broadcast to active sessions & tabs
    const targetUserId = (linkedUser?._id || employee.userId)?.toString();
    try {
      const io = getIO();
      if (targetUserId) {
        io.to(`user_${targetUserId}`).emit("permissions_updated", {
          employeeId: employee._id.toString(),
          revision: result.revision,
          updatedAt: result.lastPermissionUpdate,
        });
      }
      io.to("admin_room").emit("dashboard_update", { type: "permissions_updated", employeeId: employee._id.toString() });
    } catch {}

    return result;
  }

  /**
   * Resets an employee's permissions to zero access atomically.
   */
  static async resetEmployeePermissions(
    employeeId: string,
    adminUser: { userId: string; name?: string; email: string; role: string },
    meta: RequestMeta
  ) {
    if (adminUser.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "Only Super Administrators can reset employee permissions.");
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) throw new ApiError(404, "Employee not found");

    const linkedUser = employee.userId
      ? await User.findById(employee.userId).select("_id role")
      : await User.findOne({ email: employee.email.toLowerCase() }).select("_id role");

    if (linkedUser?.role === "SUPER_ADMIN") {
      throw new ApiError(400, "Cannot reset permissions for a Super Admin account.");
    }

    const result = await withOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      const previous = await EmployeePermission.find({ employeeId: employee._id }, null, opts).lean();

      await EmployeePermission.deleteMany({ employeeId: employee._id }, opts);

      const revDoc = await PermissionRevision.findOneAndUpdate(
        { employeeId: employee._id },
        {
          $inc: { revision: 1 },
          $set: {
            userId: linkedUser?._id || employee.userId,
            lastUpdatedBy: new mongoose.Types.ObjectId(adminUser.userId),
          },
        },
        { upsert: true, new: true, ...opts }
      );

      const now = new Date();
      await Employee.findByIdAndUpdate(employee._id, { $set: { lastPermissionUpdate: now } }, opts);

      await PermissionAuditLog.create(
        [
          {
            employeeId: employee._id,
            targetUserId: linkedUser?._id || employee.userId,
            adminId: new mongoose.Types.ObjectId(adminUser.userId),
            adminName: adminUser.name || "Super Admin",
            adminEmail: adminUser.email,
            action: "RESET_ACCESS",
            resourceKey: "*",
            resourceName: "All Modules",
            previousPermissions: previous.map((p) => ({
              resourceKey: p.resourceKey,
              allowedActions: p.allowedActions,
              scope: p.scope,
            })),
            newPermissions: [],
            revision: revDoc.revision,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            timestamp: now,
          },
        ],
        opts
      );

      return { revision: revDoc.revision, lastPermissionUpdate: now };
    });

    const targetUserId = (linkedUser?._id || employee.userId)?.toString();
    try {
      const io = getIO();
      if (targetUserId) {
        io.to(`user_${targetUserId}`).emit("permissions_updated", {
          employeeId: employee._id.toString(),
          revision: result.revision,
          reset: true,
        });
      }
      io.to("admin_room").emit("dashboard_update");
    } catch {}

    return result;
  }

  /**
   * Updates employee & user account status (active | suspended | deactivated).
   * Suspending or deactivating revokes all active refresh tokens and pushes instant socket lockout.
   * Reactivating does NOT grant new permissions; it restores only existing EmployeePermission rows.
   */
  static async updateEmployeeAccountStatus(
    employeeId: string,
    newStatus: "active" | "suspended" | "deactivated",
    adminUser: { userId: string; name?: string; email: string; role: string },
    meta: RequestMeta
  ) {
    if (adminUser.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "Only Super Administrators can change employee account access status.");
    }

    if (!["active", "suspended", "deactivated"].includes(newStatus)) {
      throw new ApiError(400, "Invalid account status. Must be active, suspended, or deactivated.");
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) throw new ApiError(404, "Employee not found");

    const linkedUser = employee.userId
      ? await User.findById(employee.userId)
      : await User.findOne({ email: employee.email.toLowerCase() });

    if (linkedUser?.role === "SUPER_ADMIN") {
      throw new ApiError(400, "Cannot suspend or deactivate a Super Admin account here.");
    }

    const previousStatus = employee.status;

    const result = await withOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};

      employee.status = newStatus;
      if (linkedUser && !employee.userId) {
        employee.userId = linkedUser._id as any;
      }
      await employee.save(opts);

      if (linkedUser) {
        linkedUser.status = newStatus;
        await linkedUser.save(opts);

        if (newStatus !== "active") {
          await RefreshToken.updateMany(
            { userId: linkedUser._id, isRevoked: false },
            { $set: { isRevoked: true } },
            opts
          );
        }
      }

      const revDoc = await PermissionRevision.findOneAndUpdate(
        { employeeId: employee._id },
        {
          $inc: { revision: 1 },
          $set: {
            userId: linkedUser?._id,
            lastUpdatedBy: new mongoose.Types.ObjectId(adminUser.userId),
          },
        },
        { upsert: true, new: true, ...opts }
      );

      await PermissionAuditLog.create(
        [
          {
            employeeId: employee._id,
            targetUserId: linkedUser?._id,
            adminId: new mongoose.Types.ObjectId(adminUser.userId),
            adminName: adminUser.name || "Super Admin",
            adminEmail: adminUser.email,
            action: "STATUS_CHANGE",
            resourceKey: "account_status",
            resourceName: "Employee Account Status",
            previousPermissions: { status: previousStatus },
            newPermissions: { status: newStatus },
            revision: revDoc.revision,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            timestamp: new Date(),
          },
        ],
        opts
      );

      return { status: newStatus, revision: revDoc.revision };
    });

    const targetUserId = linkedUser?._id?.toString();
    try {
      const io = getIO();
      if (targetUserId) {
        io.to(`user_${targetUserId}`).emit("account_status_changed", {
          employeeId: employee._id.toString(),
          status: newStatus,
          revision: result.revision,
        });
        if (newStatus !== "active") {
          const sockets = await io.in(`user_${targetUserId}`).fetchSockets();
          for (const s of sockets) {
            s.disconnect(true);
          }
        }
      }
      io.to("admin_room").emit("dashboard_update");
    } catch {}

    return result;
  }

  /**
   * Returns live dynamic portal navigation and permissions for the currently authenticated user.
   */
  static async getPortalAccessForUser(reqUser: {
    userId: string;
    email: string;
    name?: string;
    role: string;
    permissions?: string[];
    employeeId?: string;
    permissionRevision?: number;
    resourceScopes?: Record<string, string>;
  }) {
    const isSuperAdmin = reqUser.role === "SUPER_ADMIN";
    const permissions = reqUser.permissions || [];
    const permSet = new Set(permissions);

    const resources = await PermissionResource.find({ isActive: true })
      .sort({ "visibility.order": 1, name: 1 })
      .lean();

    const fallbackList = resources.length > 0 ? resources : PERMISSION_RESOURCE_REGISTRY;

    const authorizedResources = fallbackList
      .filter((res) => {
        if (isSuperAdmin) return true;
        if (res.isSuperAdminOnly) return false;
        return permSet.has(res.requiredViewPermission);
      })
      .map((res) => {
        const allowedActions = isSuperAdmin
          ? (res.availableActions || []).map((a) => a.permissionKey)
          : (res.availableActions || [])
              .map((a) => a.permissionKey)
              .filter((k) => permSet.has(k));

        return {
          resourceKey: res.resourceKey,
          name: res.name,
          description: res.description,
          category: res.category,
          parentResource: res.parentResource || null,
          route: res.route,
          routePatterns: res.routePatterns || [res.route],
          employeeRoute: res.employeeRoute,
          requiredViewPermission: res.requiredViewPermission,
          allowedActions,
          scope: isSuperAdmin ? "all" : reqUser.resourceScopes?.[res.resourceKey] || "assigned",
          visibility: res.visibility,
          isSuperAdminOnly: res.isSuperAdminOnly,
        };
      });

    let employeeProfile: any = null;
    if (reqUser.employeeId) {
      employeeProfile = await Employee.findById(reqUser.employeeId)
        .select("employeeId name email department designation employmentType status lastPermissionUpdate")
        .lean();
    }

    return {
      user: {
        userId: reqUser.userId,
        name: reqUser.name,
        email: reqUser.email,
        role: reqUser.role,
      },
      employee: employeeProfile,
      revision: reqUser.permissionRevision || 1,
      permissions,
      resourceScopes: reqUser.resourceScopes || {},
      authorizedResources,
    };
  }

  /**
   * Returns paginated audit history for an employee.
   */
  static async getEmployeeAuditHistory(employeeId: string, page: number = 1, limit: number = 50) {
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      throw new ApiError(400, "Invalid employee ID");
    }

    const skip = (Math.max(1, page) - 1) * limit;
    const [logs, total] = await Promise.all([
      PermissionAuditLog.find({ employeeId })
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PermissionAuditLog.countDocuments({ employeeId }),
    ]);

    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
