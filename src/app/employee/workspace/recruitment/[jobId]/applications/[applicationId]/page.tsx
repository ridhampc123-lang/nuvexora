"use client";

import React from "react";
import { usePermissions } from "@/providers/access-provider";
import { UnauthorizedAccess } from "@/components/auth/unauthorized-access";
import CandidateProfilePage from "@/app/admin/careers/[jobId]/applications/[applicationId]/page";

export default function EmployeeRecruitmentCandidateDetailPage() {
  const { hasAnyPermission } = usePermissions();

  if (!hasAnyPermission("recruitment.view", "recruitment.manage_applications")) {
    return (
      <UnauthorizedAccess
        title="Candidate Profile Access Denied"
        message="You do not have permission to view candidate profiles."
        backHref="/employee/workspace/recruitment"
      />
    );
  }

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-3xl p-4 sm:p-6 border border-slate-800/60">
      <CandidateProfilePage />
    </div>
  );
}
