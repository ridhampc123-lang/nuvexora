import { Response } from "express";
import { AuthenticatedRequest } from "../types/index.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { PermissionService } from "../services/permission.service.js";
import { syncPermissionRegistryToDB } from "../registry/permission-registry.js";

const paramStr = (v: string | string[] | undefined): string =>
  Array.isArray(v) ? v[0] || "" : v || "";

/**
 * GET /api/v1/admin/access/resources
 * Super Admin only — returns all dynamically registered Admin Panel resources & actions.
 */
export const getDynamicPermissionResources = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    let resources = await PermissionService.getRegisteredResources(true);
    if (resources.length === 0) {
      await syncPermissionRegistryToDB();
      resources = await PermissionService.getRegisteredResources(true);
    }
    return res
      .status(200)
      .json(new ApiResponse(200, resources, "Dynamic permission resources retrieved successfully"));
  }
);

/**
 * GET /api/v1/admin/employees/:id/access
 * Super Admin only — returns employee profile, assigned permissions, revision & audit history.
 */
export const getEmployeeAccess = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const employeeId = paramStr(req.params.id);
    const data = await PermissionService.getEmployeeAccessProfile(employeeId);
    return res
      .status(200)
      .json(new ApiResponse(200, data, "Employee access configuration retrieved successfully"));
  }
);

/**
 * PUT /api/v1/admin/employees/:id/access
 * Super Admin only — saves explicit page and action permissions inside an atomic transaction.
 */
export const updateEmployeeAccess = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user || req.user.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "Only Super Administrators can modify employee permissions.");
    }

    const employeeId = paramStr(req.params.id);
    const { pages } = req.body;

    const result = await PermissionService.saveEmployeePermissions(
      employeeId,
      pages || [],
      {
        userId: req.user.userId,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
      },
      {
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.get("user-agent") || "Unknown",
      }
    );

    return res
      .status(200)
      .json(new ApiResponse(200, result, "Employee page access updated and synced immediately."));
  }
);

/**
 * POST /api/v1/admin/employees/:id/access/reset
 * Super Admin only — resets employee access to zero pages/actions.
 */
export const resetEmployeeAccess = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user || req.user.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "Only Super Administrators can reset employee permissions.");
    }

    const employeeId = paramStr(req.params.id);
    const result = await PermissionService.resetEmployeePermissions(
      employeeId,
      {
        userId: req.user.userId,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
      },
      {
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.get("user-agent") || "Unknown",
      }
    );

    return res
      .status(200)
      .json(new ApiResponse(200, result, "Employee permissions reset to no access."));
  }
);

/**
 * PATCH /api/v1/admin/employees/:id/status
 * Super Admin only — updates account status (active | suspended | deactivated).
 */
export const updateEmployeeAccountStatus = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user || req.user.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "Only Super Administrators can modify employee account status.");
    }

    const employeeId = paramStr(req.params.id);
    const { status } = req.body;

    const result = await PermissionService.updateEmployeeAccountStatus(
      employeeId,
      status,
      {
        userId: req.user.userId,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
      },
      {
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.get("user-agent") || "Unknown",
      }
    );

    return res
      .status(200)
      .json(new ApiResponse(200, result, `Employee account status updated to ${status}.`));
  }
);

/**
 * GET /api/v1/admin/employees/:id/access-history
 * Super Admin only — returns immutable audit log history for an employee.
 */
export const getEmployeeAccessHistory = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const employeeId = paramStr(req.params.id);
    const page = Number(req.query.page || 1);
    const limit = Math.min(100, Number(req.query.limit || 50));

    const data = await PermissionService.getEmployeeAuditHistory(employeeId, page, limit);
    return res
      .status(200)
      .json(new ApiResponse(200, data, "Employee access history retrieved successfully"));
  }
);

/**
 * GET /api/v1/employee/access/me
 * Authenticated user — returns authoritative live permissions, revision, and dynamic sidebar items.
 */
export const getMyPortalAccess = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    const data = await PermissionService.getPortalAccessForUser(req.user);
    return res
      .status(200)
      .json(new ApiResponse(200, data, "Live portal access resolved successfully"));
  }
);
