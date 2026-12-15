"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { UnauthorizedAccess } from "@/components/auth/unauthorized-access";

const LoadingPane = () => (
  <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
    <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
    <span className="text-xs font-semibold">Loading authorized workspace module...</span>
  </div>
);

const MODULE_COMPONENT_MAP: Record<string, React.ComponentType<any>> = {
  dashboard: dynamic(() => import("@/app/employee/page"), { loading: LoadingPane }),
  leads: dynamic(() => import("@/app/admin/leads/page"), { loading: LoadingPane }),
  clients: dynamic(() => import("@/app/admin/clients/page"), { loading: LoadingPane }),
  companies: dynamic(() => import("@/app/admin/companies/page"), { loading: LoadingPane }),
  projects: dynamic(() => import("@/app/admin/projects/page"), { loading: LoadingPane }),
  tasks: dynamic(() => import("@/app/admin/tasks/page"), { loading: LoadingPane }),
  milestones: dynamic(() => import("@/app/admin/milestones/page"), { loading: LoadingPane }),
  recruitment: dynamic(() => import("@/app/admin/careers/page"), { loading: LoadingPane }),
  career_assistance: dynamic(() => import("@/app/admin/career-assistance/page"), { loading: LoadingPane }),
  employees: dynamic(() => import("@/app/admin/employees/page"), { loading: LoadingPane }),
  departments: dynamic(() => import("@/app/admin/departments/page"), { loading: LoadingPane }),
  attendance: dynamic(() => import("@/app/admin/attendance/page"), { loading: LoadingPane }),
  leave: dynamic(() => import("@/app/admin/leave/page"), { loading: LoadingPane }),
  meetings: dynamic(() => import("@/app/admin/meetings/page"), { loading: LoadingPane }),
  calendar: dynamic(() => import("@/app/admin/calendar/page"), { loading: LoadingPane }),
  messages: dynamic(() => import("@/app/admin/messages/page"), { loading: LoadingPane }),
  support: dynamic(() => import("@/app/admin/support/page"), { loading: LoadingPane }),
  invoices: dynamic(() => import("@/app/admin/invoices/page"), { loading: LoadingPane }),
  payments: dynamic(() => import("@/app/admin/payments/page"), { loading: LoadingPane }),
  proposals: dynamic(() => import("@/app/admin/proposals/page"), { loading: LoadingPane }),
  contracts: dynamic(() => import("@/app/admin/contracts/page"), { loading: LoadingPane }),
  files: dynamic(() => import("@/app/admin/files/page"), { loading: LoadingPane }),
  reports: dynamic(() => import("@/app/admin/reports/page"), { loading: LoadingPane }),
  analytics: dynamic(() => import("@/app/admin/analytics/page"), { loading: LoadingPane }),
  blog: dynamic(() => import("@/app/admin/blog/page"), { loading: LoadingPane }),
  portfolio: dynamic(() => import("@/app/admin/portfolio/page"), { loading: LoadingPane }),
  case_studies: dynamic(() => import("@/app/admin/case-studies/page"), { loading: LoadingPane }),
  services: dynamic(() => import("@/app/admin/services/page"), { loading: LoadingPane }),
  pricing: dynamic(() => import("@/app/admin/pricing/page"), { loading: LoadingPane }),
  media: dynamic(() => import("@/app/admin/media/page"), { loading: LoadingPane }),
};

export function WorkspaceModuleRenderer({ resourceKey }: { resourceKey: string }) {
  const key = resourceKey.toLowerCase();
  const Component = MODULE_COMPONENT_MAP[key];

  if (!Component) {
    return (
      <UnauthorizedAccess
        title="Module Not Available"
        message="This module is either unregistered or restricted to Super Administrators."
        backHref="/employee"
      />
    );
  }

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-3xl p-4 sm:p-6 border border-slate-800/60">
      <Component />
    </div>
  );
}
