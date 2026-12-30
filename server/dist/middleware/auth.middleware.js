"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.optionalAuth = exports.requireAdmin = exports.requireSuperAdmin = exports.requireRoleOrPermission = exports.requireAllPermissions = exports.requirePermission = exports.authorizeRoles = exports.authenticateJWT = exports.authorize = exports.requireRole = exports.verifyJWT = void 0;
const api_error_js_1 = require("../utils/api-error.js");
const user_model_js_1 = require("../models/user.model.js");
const permission_service_js_1 = require("../services/permission.service.js");
const jwt_helper_js_1 = require("../helpers/jwt.helper.js");
const verifyJWT = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        let token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
        if (!token && req.cookies?.accessToken) {
            token = req.cookies.accessToken;
        }
        if (!token) {
            throw new api_error_js_1.ApiError(401, "Authentication required.");
        }
        const decoded = (0, jwt_helper_js_1.verifyAccessToken)(token);
        const user = await user_model_js_1.User.findById(decoded.userId).select("status permissionsOverride role email name");
        if (!user || user.status === "soft_deleted") {
            throw new api_error_js_1.ApiError(401, "Account no longer exists.");
        }
        if (user.status !== "active") {
            throw new api_error_js_1.ApiError(403, `Account is ${user.status}. Access blocked.`);
        }
        const authz = await permission_service_js_1.PermissionService.resolveAuthorizationForUser({
            _id: user._id,
            role: user.role,
            email: user.email,
            status: user.status,
            permissionsOverride: user.permissionsOverride,
        });
        res.setHeader("X-Permission-Revision", String(authz.revision));
        req.user = {
            userId: user._id.toString(),
            email: user.email,
            name: user.name,
            role: user.role,
            permissions: authz.permissions,
            employeeId: authz.employeeId,
            permissionRevision: authz.revision,
            resourceScopes: authz.resourceScopes,
        };
        next();
    }
    catch (error) {
        if (error instanceof api_error_js_1.ApiError) {
            return next(error);
        }
        return next(new api_error_js_1.ApiError(401, "Invalid or expired authentication token"));
    }
};
exports.verifyJWT = verifyJWT;
const requireRole = (...allowedRoles) => {
    return (req, _res, next) => {
        if (!req.user) {
            return next(new api_error_js_1.ApiError(401, "Authentication required"));
        }
        if (req.user.role === "SUPER_ADMIN") {
            return next();
        }
        if (!allowedRoles.includes(req.user.role)) {
            return next(new api_error_js_1.ApiError(403, "Access denied. Insufficient role privileges."));
        }
        next();
    };
};
exports.requireRole = requireRole;
exports.authorize = exports.requireRole;
exports.authenticateJWT = exports.verifyJWT;
exports.authorizeRoles = exports.requireRole;
const requirePermission = (...requiredPermissions) => {
    return (req, _res, next) => {
        if (!req.user) {
            return next(new api_error_js_1.ApiError(401, "Authentication required"));
        }
        // Super Admin has unrestricted wildcard access
        if (req.user.role === "SUPER_ADMIN") {
            return next();
        }
        const userPermissions = req.user.permissions || [];
        const hasPermission = requiredPermissions.some((p) => userPermissions.includes(p));
        if (!hasPermission) {
            return next(new api_error_js_1.ApiError(403, "Access denied. You do not have permission to perform this action."));
        }
        next();
    };
};
exports.requirePermission = requirePermission;
const requireAllPermissions = (...requiredPermissions) => {
    return (req, _res, next) => {
        if (!req.user) {
            return next(new api_error_js_1.ApiError(401, "Authentication required"));
        }
        if (req.user.role === "SUPER_ADMIN") {
            return next();
        }
        const userPermissions = req.user.permissions || [];
        const hasAll = requiredPermissions.every((p) => userPermissions.includes(p));
        if (!hasAll) {
            return next(new api_error_js_1.ApiError(403, "Access denied. Missing required permissions."));
        }
        next();
    };
};
exports.requireAllPermissions = requireAllPermissions;
const requireRoleOrPermission = (allowedRoles, requiredPermissions) => {
    return (req, _res, next) => {
        if (!req.user) {
            return next(new api_error_js_1.ApiError(401, "Authentication required"));
        }
        if (req.user.role === "SUPER_ADMIN" || allowedRoles.includes(req.user.role)) {
            return next();
        }
        const userPermissions = req.user.permissions || [];
        const hasPermission = requiredPermissions.some((p) => userPermissions.includes(p));
        if (!hasPermission) {
            return next(new api_error_js_1.ApiError(403, "Access denied. Insufficient authorization."));
        }
        next();
    };
};
exports.requireRoleOrPermission = requireRoleOrPermission;
const requireSuperAdmin = (req, _res, next) => {
    if (!req.user) {
        return next(new api_error_js_1.ApiError(401, "Authentication required"));
    }
    if (req.user.role !== "SUPER_ADMIN") {
        return next(new api_error_js_1.ApiError(403, "Access denied. Super Administrator authorization required."));
    }
    next();
};
exports.requireSuperAdmin = requireSuperAdmin;
exports.requireAdmin = (0, exports.requireRole)("SUPER_ADMIN", "ADMIN");
const optionalAuth = async (req, _res, next) => {
    try {
        const authHeader = req.headers.authorization;
        let token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
        if (!token && req.cookies?.accessToken) {
            token = req.cookies.accessToken;
        }
        if (token) {
            const decoded = (0, jwt_helper_js_1.verifyAccessToken)(token);
            req.user = decoded;
        }
    }
    catch {
        // Ignore invalid token for optional auth
    }
    next();
};
exports.optionalAuth = optionalAuth;
