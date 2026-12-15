"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Lock, LogOut, ShieldAlert } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";

interface UnauthorizedAccessProps {
  title?: string;
  message?: string;
  backHref?: string;
  backLabel?: string;
  showLogout?: boolean;
}

export function UnauthorizedAccess({
  title = "Access Restricted",
  message = "You do not have permission to view this page or perform this action. If you believe you need access, contact your Super Administrator.",
  backHref = "/employee",
  backLabel = "Return to Authorized Portal",
  showLogout = true,
}: UnauthorizedAccessProps) {
  const { logout } = useAuth();

  return (
    <div className="min-h-[70vh] w-full flex items-center justify-center p-6">
      <div className="max-w-md w-full p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-6 text-center animate-in fade-in zoom-in-95">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[11px] font-extrabold uppercase tracking-wider border border-rose-500/25">
            <Lock className="w-3.5 h-3.5" />
            <span>403 · Unauthorized</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {message}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-2">
          <Link
            href={backHref}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg shadow-blue-600/25 transition-all flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{backLabel}</span>
          </Link>

          {showLogout && (
            <button
              type="button"
              onClick={() => {
                logout();
                window.location.href = "/login";
              }}
              className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out & Switch Account</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
