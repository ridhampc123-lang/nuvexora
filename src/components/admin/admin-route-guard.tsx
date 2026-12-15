"use client";

import React, { useMemo } from "react";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { usePermissions } from "@/providers/access-provider";
import { UnauthorizedAccess } from "@/components/auth/unauthorized-access";

function matchAdminRoute(pattern: string, pathname: string): boolean {
  const cleanPath = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  const cleanPattern = pattern.replace(/\/+$/, "") || "/";
  if (cleanPattern === cleanPath) return true;
  const patternParts = cleanPattern.split("/");
  const pathParts = cleanPath.split("/");
  if (patternParts.length !== pathParts.length) return false;
  return patternParts.every((seg, i) => {
    if (seg.startsWith(":") || (seg.startsWith("[") && seg.endsWith("]"))) {
      return pathParts[i].length > 0;
    }
    return seg === pathParts[i];
  });
}

export function AdminRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isSuperAdmin, isLoading, authorizedResources } = usePermissions();

  const isAllowed = useMemo(() => {
    if (isSuperAdmin) return true;

    const clean = pathname.replace(/\/+$/, "") || "/admin";

    // Super Admin only security & permission management routes
    const superAdminPrefixes = [
      "/admin/users",
      "/admin/roles",
      "/admin/permissions",
      "/admin/backup",
      "/admin/settings",
      "/admin/audit-logs",
    ];
    if (superAdminPrefixes.some((p) => clean === p || clean.startsWith(`${p}/`))) {
      return false;
    }
    if (/^\/admin\/employees\/[^/]+\/access$/.test(clean)) {
      return false;
    }

    // Match against registered authorized resources; unregistered routes denied by default
    return authorizedResources.some(
      (res) =>
        !res.isSuperAdminOnly &&
        (res.routePatterns || [res.route]).some((pattern) => matchAdminRoute(pattern, clean))
    );
  }, [isSuperAdmin, pathname, authorizedResources]);

  if (!isSuperAdmin && isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="text-xs font-mono uppercase tracking-wider">
          Verifying Admin Module Access...
        </span>
      </div>
    );
  }

  if (!isAllowed) {
    return (
      <UnauthorizedAccess
        title="Admin Resource Restricted"
        message="You do not have permission to access this Admin Panel module, or this resource is restricted to Super Administrators only."
        backHref="/employee"
        backLabel="Go to Employee Portal"
      />
    );
  }

  return <>{children}</>;
}
