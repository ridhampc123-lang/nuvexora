"use client";

import React from "react";
import { usePermissions } from "@/providers/access-provider";

interface PermissionGateProps {
  permission?: string;
  anyOf?: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Renders children only when the authenticated user explicitly holds
 * the required granular permission(s) verified by the backend.
 */
export function PermissionGate({
  permission,
  anyOf,
  children,
  fallback = null,
}: PermissionGateProps) {
  const { hasPermission, hasAnyPermission } = usePermissions();

  if (permission && !hasPermission(permission)) {
    return <>{fallback}</>;
  }

  if (anyOf && anyOf.length > 0 && !hasAnyPermission(...anyOf)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
