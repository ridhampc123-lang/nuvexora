"use client";

import React, { useMemo, useState } from "react";
import { Key, Lock, ShieldCheck, CheckCircle2, Search, Loader2 } from "lucide-react";
import { useDynamicPermissionResourcesQuery } from "@/hooks/use-api-queries";
import type { PermissionResourceItem } from "@/types/access";

export default function PermissionsPage() {
  const { data: resources = [], isLoading } = useDynamicPermissionResourcesQuery();
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (resources as PermissionResourceItem[]).filter((r) => {
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.resourceKey.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.route.toLowerCase().includes(q) ||
        r.availableActions.some((a) => a.permissionKey.toLowerCase().includes(q))
      );
    });
  }, [resources, search]);

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 text-white p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-widest">
            <Key className="w-4 h-4" />
            <span>Dynamic Permission Resource Registry</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Centralized Module & Action Registry
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm">
            Every registered Admin Panel module, route pattern, and explicit action key is automatically synchronized here. Manage per-employee access inside Employee Management.
          </p>
        </div>

        <div className="px-4 py-2 rounded-2xl bg-slate-800 border border-slate-700 text-xs font-mono text-blue-400 shrink-0">
          {resources.length} Registered Modules
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Filter modules, routes, or permission keys..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs outline-none focus:border-blue-500"
        />
      </div>

      {/* Registry Table */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-16 text-center text-slate-400 flex flex-col items-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
            <span className="text-xs font-semibold">Loading centralized permission registry...</span>
          </div>
        ) : filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                  <th className="p-4 pl-6">Resource</th>
                  <th className="p-4">Category & Route</th>
                  <th className="p-4">Explicit Action Keys</th>
                  <th className="p-4 pr-6 text-right">Protection Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300">
                {filtered.map((res) => (
                  <tr key={res.resourceKey} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top">
                    <td className="p-4 pl-6">
                      <div className="font-bold text-slate-900 dark:text-white">{res.name}</div>
                      <div className="font-mono text-[10px] text-blue-600 dark:text-blue-400 mt-0.5">
                        {res.resourceKey}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                        {res.description}
                      </p>
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-slate-800 dark:text-slate-200">{res.category}</div>
                      <div className="font-mono text-[10px] text-slate-400 mt-1">{res.route}</div>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5 max-w-md">
                        {res.availableActions.map((act) => (
                          <span
                            key={act.permissionKey}
                            className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-700 dark:text-slate-300"
                            title={act.label}
                          >
                            {act.permissionKey}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-4 pr-6 text-right">
                      {res.isSuperAdminOnly ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                          <Lock className="w-3 h-3" /> SUPER ADMIN ONLY
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" /> DELEGABLE (DENY DEFAULT)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <ShieldCheck className="w-12 h-12 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
              No Matching Resources
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
