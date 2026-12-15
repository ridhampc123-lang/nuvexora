"use client";

import React from "react";
import { usePermissions } from "@/providers/access-provider";
import { UnauthorizedAccess } from "@/components/auth/unauthorized-access";
import ClientProfilePage from "@/app/admin/clients/[id]/page";

export default function EmployeeClientDetailPage() {
  const { hasPermission } = usePermissions();

  if (!hasPermission("clients.view")) {
    return (
      <UnauthorizedAccess
        title="Client Profile Access Denied"
        message="You do not have permission to view client profiles."
        backHref="/employee"
      />
    );
  }

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-3xl p-4 sm:p-6 border border-slate-800/60">
      <ClientProfilePage />
    </div>
  );
}
