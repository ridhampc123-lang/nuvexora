"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { useAuth } from "@/providers/auth-provider";
import { SoftverraLogoMark } from "@/components/common/softverra-logo-mark";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { apiClient } from "@/lib/api/api-client";
import { LogOut, GraduationCap } from "lucide-react";

export default function MentorLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await apiClient.post("/auth/logout");
    } catch {}
    logout();
    router.push("/login");
  };

  return (
    <AuthGuard
      allowedRoles={[
        "MENTOR",
        "SUPER_ADMIN",
        "ADMIN",
        "MANAGER",
        "DEVELOPER",
        "DESIGNER",
        "QA_ENGINEER",
        "EMPLOYEE",
      ]}
      portalName="Mentor Workspace"
    >
      <div className="flex flex-col h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between shrink-0">
          <Link href="/mentor" className="flex items-center gap-2.5">
            <SoftverraLogoMark className="w-8 h-8" />
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm tracking-tight">Softverra</span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 text-[10px] font-bold uppercase inline-flex items-center gap-1">
                <GraduationCap className="w-3 h-3" /> Mentor Portal
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
              {user?.name} ({user?.role})
            </span>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </header>
        <main className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8" data-lenis-prevent>
          {children}
        </main>
      </div>
    </AuthGuard>
  );
}
