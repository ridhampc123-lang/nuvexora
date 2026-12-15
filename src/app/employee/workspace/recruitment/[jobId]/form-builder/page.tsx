"use client";

import React from "react";
import { usePermissions } from "@/providers/access-provider";
import { UnauthorizedAccess } from "@/components/auth/unauthorized-access";
import JobFormBuilderPage from "@/app/admin/careers/[jobId]/form-builder/page";

export default function EmployeeRecruitmentFormBuilderPage() {
  const { hasAnyPermission } = usePermissions();

  if (!hasAnyPermission("recruitment.manage_forms")) {
    return (
      <UnauthorizedAccess
        title="Form Builder Access Denied"
        message="You do not have permission to configure job application forms."
        backHref="/employee/workspace/recruitment"
      />
    );
  }

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-3xl p-4 sm:p-6 border border-slate-800/60">
      <JobFormBuilderPage />
    </div>
  );
}
