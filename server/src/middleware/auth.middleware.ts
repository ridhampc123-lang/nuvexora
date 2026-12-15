import { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AuthenticatedRequest, IUserPayload } from "../types/index.js";
import { ApiError } from "../utils/api-error.js";
import { User } from "../models/user.model.js";
import { PermissionService } from "../services/permission.service.js";

export const verifyJWT = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    let token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
    if (!token && (req as any).cookies?.accessToken) {
      token = (req as any).cookies.accessToken;
    }

    if (!token) {
      throw new ApiError(401, "Authentication required.");
    }

    const secret = process.env.JWT_SECRET;
    if (!secret && process.env.NODE_ENV === "production") {
      throw new ApiError(500, "Server security configuration error");
    }
    const jwtSecret = secret || "nuvexora_dev_jwt_secret_key_minimum_32_characters_secure";
    const decoded = jwt.verify(token, jwtSecret) as IUserPayload;

    const user = await User.findById(decoded.userId).select(
      "status permissionsOverride role email name"
    );
    if (!user || user.status === "soft_deleted") {
      throw new ApiError(401, "Account no longer exists.");
    }

    if (user.status !== "active") {
      throw new ApiError(403, `Account is ${user.status}. Access blocked.`);
    }

    const authz = await PermissionService.resolveAuthorizationForUser({
      _id: user._id as any,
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
  } catch (error: any) {
    if (error instanceof ApiError) {
      return next(error);
    }
    return next(new ApiError(401, "Invalid or expired authentication token"));
  }
};

export const requireRole = (...allowedRoles: string[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }

    if (req.user.role === "SUPER_ADMIN") {
      return next();
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, "Access denied. Insufficient role privileges."));
    }

    next();
  };
};

export const authorize = requireRole;
export const authenticateJWT = verifyJWT;
export const authorizeRoles = requireRole;

export const requirePermission = (...requiredPermissions: string[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }

    // Super Admin has unrestricted wildcard access
    if (req.user.role === "SUPER_ADMIN") {
      return next();
    }

    const userPermissions = req.user.permissions || [];
    const hasPermission = requiredPermissions.some((p) => userPermissions.includes(p));

    if (!hasPermission) {
      return next(
        new ApiError(403, "Access denied. You do not have permission to perform this action.")
      );
    }

    next();
  };
};

export const requireAllPermissions = (...requiredPermissions: string[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }

    if (req.user.role === "SUPER_ADMIN") {
      return next();
    }

    const userPermissions = req.user.permissions || [];
    const hasAll = requiredPermissions.every((p) => userPermissions.includes(p));

    if (!hasAll) {
      return next(
        new ApiError(403, "Access denied. Missing required permissions.")
      );
    }

    next();
  };
};

export const requireRoleOrPermission = (allowedRoles: string[], requiredPermissions: string[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }

    if (req.user.role === "SUPER_ADMIN" || allowedRoles.includes(req.user.role)) {
      return next();
    }

    const userPermissions = req.user.permissions || [];
    const hasPermission = requiredPermissions.some((p) => userPermissions.includes(p));

    if (!hasPermission) {
      return next(
        new ApiError(403, "Access denied. Insufficient authorization.")
      );
    }

    next();
  };
};

export const requireSuperAdmin = (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
  if (!req.user) {
    return next(new ApiError(401, "Authentication required"));
  }
  if (req.user.role !== "SUPER_ADMIN") {
    return next(new ApiError(403, "Access denied. Super Administrator authorization required."));
  }
  next();
};

export const requireAdmin = requireRole("SUPER_ADMIN", "ADMIN");

export const optionalAuth = async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    let token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
    if (!token && (req as any).cookies?.accessToken) {
      token = (req as any).cookies.accessToken;
    }

    if (token) {
      const secret = process.env.JWT_SECRET || "nuvexora_dev_jwt_secret_key_minimum_32_characters_secure";
      const decoded = jwt.verify(token, secret) as IUserPayload;
      req.user = decoded;
    }
  } catch {
    // Ignore invalid token for optional auth
  }
  next();
};
