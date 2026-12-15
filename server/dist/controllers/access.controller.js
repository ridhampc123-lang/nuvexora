"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMyPortalAccess = exports.getEmployeeAccessHistory = exports.updateEmployeeAccountStatus = exports.resetEmployeeAccess = exports.updateEmployeeAccess = exports.getEmployeeAccess = exports.getDynamicPermissionResources = void 0;
const async_handler_js_1 = require("../utils/async-handler.js");
const api_response_js_1 = require("../utils/api-response.js");
const api_error_js_1 = require("../utils/api-error.js");
const permission_service_js_1 = require("../services/permission.service.js");
const permission_registry_js_1 = require("../registry/permission-registry.js");
const paramStr = (v) => Array.isArray(v) ? v[0] || "" : v || "";
/**
 * GET /api/v1/admin/access/resources
 * Super Admin only — returns all dynamically registered Admin Panel resources & actions.
 */
exports.getDynamicPermissionResources = (0, async_handler_js_1.asyncHandler)(async (_req, res) => {
    let resources = await permission_service_js_1.PermissionService.getRegisteredResources(true);
    if (resources.length === 0) {
        await (0, permission_registry_js_1.syncPermissionRegistryToDB)();
        resources = await permission_service_js_1.PermissionService.getRegisteredResources(true);
    }
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, resources, "Dynamic permission resources retrieved successfully"));
});
/**
 * GET /api/v1/admin/employees/:id/access
 * Super Admin only — returns employee profile, assigned permissions, revision & audit history.
 */
exports.getEmployeeAccess = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const employeeId = paramStr(req.params.id);
    const data = await permission_service_js_1.PermissionService.getEmployeeAccessProfile(employeeId);
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, data, "Employee access configuration retrieved successfully"));
});
/**
 * PUT /api/v1/admin/employees/:id/access
 * Super Admin only — saves explicit page and action permissions inside an atomic transaction.
 */
exports.updateEmployeeAccess = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    if (!req.user || req.user.role !== "SUPER_ADMIN") {
        throw new api_error_js_1.ApiError(403, "Only Super Administrators can modify employee permissions.");
    }
    const employeeId = paramStr(req.params.id);
    const { pages } = req.body;
    const result = await permission_service_js_1.PermissionService.saveEmployeePermissions(employeeId, pages || [], {
        userId: req.user.userId,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
    }, {
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.get("user-agent") || "Unknown",
    });
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, result, "Employee page access updated and synced immediately."));
});
/**
 * POST /api/v1/admin/employees/:id/access/reset
 * Super Admin only — resets employee access to zero pages/actions.
 */
exports.resetEmployeeAccess = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    if (!req.user || req.user.role !== "SUPER_ADMIN") {
        throw new api_error_js_1.ApiError(403, "Only Super Administrators can reset employee permissions.");
    }
    const employeeId = paramStr(req.params.id);
    const result = await permission_service_js_1.PermissionService.resetEmployeePermissions(employeeId, {
        userId: req.user.userId,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
    }, {
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.get("user-agent") || "Unknown",
    });
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, result, "Employee permissions reset to no access."));
});
/**
 * PATCH /api/v1/admin/employees/:id/status
 * Super Admin only — updates account status (active | suspended | deactivated).
 */
exports.updateEmployeeAccountStatus = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    if (!req.user || req.user.role !== "SUPER_ADMIN") {
        throw new api_error_js_1.ApiError(403, "Only Super Administrators can modify employee account status.");
    }
    const employeeId = paramStr(req.params.id);
    const { status } = req.body;
    const result = await permission_service_js_1.PermissionService.updateEmployeeAccountStatus(employeeId, status, {
        userId: req.user.userId,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
    }, {
        ipAddress: req.ip || "127.0.0.1",
        userAgent: req.get("user-agent") || "Unknown",
    });
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, result, `Employee account status updated to ${status}.`));
});
/**
 * GET /api/v1/admin/employees/:id/access-history
 * Super Admin only — returns immutable audit log history for an employee.
 */
exports.getEmployeeAccessHistory = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    const employeeId = paramStr(req.params.id);
    const page = Number(req.query.page || 1);
    const limit = Math.min(100, Number(req.query.limit || 50));
    const data = await permission_service_js_1.PermissionService.getEmployeeAuditHistory(employeeId, page, limit);
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, data, "Employee access history retrieved successfully"));
});
/**
 * GET /api/v1/employee/access/me
 * Authenticated user — returns authoritative live permissions, revision, and dynamic sidebar items.
 */
exports.getMyPortalAccess = (0, async_handler_js_1.asyncHandler)(async (req, res) => {
    if (!req.user) {
        throw new api_error_js_1.ApiError(401, "Authentication required");
    }
    const data = await permission_service_js_1.PermissionService.getPortalAccessForUser(req.user);
    return res
        .status(200)
        .json(new api_response_js_1.ApiResponse(200, data, "Live portal access resolved successfully"));
});
