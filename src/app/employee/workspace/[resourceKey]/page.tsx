"use client";

import React from "react";
import { useParams } from "next/navigation";
import { usePermissions } from "@/providers/access-provider";
import { UnauthorizedAccess } from "@/components/auth/unauthorized-access";
import { WorkspaceModuleRenderer } from "@/components/workspace/module-renderer";
import { Loader2 } from "lucide-react";

export default function EmployeeDynamicWorkspacePage() {
  const params = useParams();
  const resourceKey = String(params.resourceKey || "").toLowerCase();
  const { canAccessResource, isLoading } = usePermissions();

  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
        <span className="text-xs font-semibold">Verifying module authorization...</span>
      </div>
    );
  }

  if (!canAccessResource(resourceKey)) {
    return (
      <UnauthorizedAccess
        title="Module Access Denied"
        message={`You do not have permission to access the "${resourceKey}" module. Contact your Super Administrator to request access.`}
        backHref="/employee"
      />
    );
  }

  return <WorkspaceModuleRenderer resourceKey={resourceKey} />;
}
